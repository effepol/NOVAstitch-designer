//! Turn a document into a machine stitch plan: generate every object (with a
//! per-object cache), apply the design options (basting,
//! knockdown), then connect runs with lock stitches, trims, jumps, stops and
//! colour changes.

use crate::sewn::Sewn;
use std::collections::hash_map::DefaultHasher;
use std::collections::HashMap;
use std::hash::{Hash, Hasher};

use crate::geom::{point_in_ring, pt, Point, Rect, Ring};
use crate::model::{Basting, Document, Fabric, LockOverride, MachineSettings, Object, ObjectLink, StitchParams, Thread, Ties};
use crate::plan::{flags, Connection, ConnectionKind, Stitch, StitchPlan};
use crate::region::{object_cover, outline, Cover};
use crate::stitches::applique::is_stop;
use crate::stitches::running::running_stitch;
use crate::stitches::{self, Run};

/// Caches generated runs keyed by a hash of the object's geometry + params +
/// fabric + thread weight.
// NOVAstitch (module 0, contract rev 2050): no clipped shapes any more, every object is sewn whole
pub struct Engine {
    cache: HashMap<u64, Vec<Run>>,
    /// NOVAstitch (module 0, contract rev 1951, 2294): the fills' cover margin (mm), the design's
    /// `nova.optimizer.fillMargin` (`model::fill_margin_of`), which the engine does not read itself.
    cover_margin: f64,
}

impl Default for Engine {
    fn default() -> Engine {
        Engine { cache: HashMap::new(), cover_margin: crate::model::COVER_MARGIN_BASE }
    }
}

/// NOVAstitch (module m, B156, B174): with the thread's density factor, not its weight number: a Serafil
/// (weight 75, its own factor) and a No. 75 are sewn apart, and changing one for the other sews again.
fn key(json: &str, fabric: Fabric, density: f64) -> u64 {
    let mut h = DefaultHasher::new();
    json.hash(&mut h);
    (fabric as u8).hash(&mut h);
    density.to_bits().hash(&mut h);
    h.finish()
}

impl Engine {
    pub fn new() -> Engine {
        Engine::default()
    }

    /// NOVAstitch (module 0, contract rev 1951, 2294): the fills' cover margin of the design sewn next
    /// (mm; its `nova.optimizer.fillMargin`, `model::fill_margin_of`). Below 0 or not a number: 1 mm.
    pub fn set_cover_margin(&mut self, mm: f64) {
        self.cover_margin = if mm.is_finite() && mm >= 0.0 { mm } else { crate::model::COVER_MARGIN_BASE };
    }

    /// Runs of an object on the design's fabric, with its thread's weight
    /// (the thread's own, else the design's).
    fn runs_for(&mut self, obj: &Object, doc: &Document, near: Option<Point>) -> Vec<Run> {
        self.runs_linked(obj, doc, near, None)
    }

    /// NOVAstitch (module 0, contract rev 1887): the runs of an object a join brings
    /// the thread to and/or takes it from (`ends`: where the link arrives, where the
    /// next one leaves, and the start the satin keeps when it is not turned to the exit);
    /// `None`: as `runs_for`.
    fn runs_linked(&mut self, obj: &Object, doc: &Document, near: Option<Point>, ends: Option<(Option<Point>, Option<Point>, Option<Point>)>) -> Vec<Run> {
        // NOVAstitch (module 0, contract rev 2646, board B196): the first visit of a column with an end left short
        let short = covered(doc, obj).map(|part| {
            let mut o = obj.clone();
            if let Some(sp) = &mut o.span {
                sp.covered = Some(part);
            }
            o
        });
        let obj = short.as_ref().unwrap_or(obj);
        // NOVAstitch (module m, B176–B178): the object's own factor (its font's thread)
        let (fabric, density) = (doc.fabric, crate::model::sewn_scale_of(doc, obj));
        crate::prof!("runs_for (incl. generate)");
        let json = {
            crate::prof!("runs_for: json key");
            // everything stitches::generate reads, stitch patterns included
            // NOVAstitch («b parte 3»): the engine's start hint too, kept apart from the user's start
            // NOVAstitch (contract rev 1908–1911): and a visit's stretch (visits share paths and stitch)
            let key = serde_json::to_string(&(&obj.paths, &obj.stitch, &obj.start, &obj.end, &obj.patterns, near.map(|p| [p.x, p.y]))).unwrap_or_default();
            let key = match &obj.span {
                Some(sp) => format!("{key}{}{}", serde_json::to_string(sp).unwrap_or_default(), sp.covered.map_or(String::new(), |c| format!("{c:?}"))),
                None => key,
            };
            match ends {
                Some((a, b, c)) => format!("{key}{}", serde_json::to_string(&(a.map(|p| [p.x, p.y]), b.map(|p| [p.x, p.y]), c.map(|p| [p.x, p.y]))).unwrap_or_default()),
                None => key,
            }
        };
        let knockdown = doc.options.knockdown;
        let k = key(&json, fabric, density) ^ (knockdown as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ self.cover_margin.to_bits().rotate_left(17);
        if let Some(r) = self.cache.get(&k) {
            return r.clone();
        }
        let mut profile = fabric.profile();
        profile.density_scale *= density;
        profile.knockdown = knockdown;
        profile.cover_margin = self.cover_margin;
        let r = match ends {
            Some((entry, exit, from)) => stitches::generate_linked(obj, &profile, near, entry, exit, from),
            None => stitches::generate_with(obj, &profile, near),
        };
        if self.cache.len() > 4000 {
            self.cache.clear();
        }
        self.cache.insert(k, r.clone());
        r
    }

    /// NOVAstitch (module 0, B11 cause 4, with r): the travel the plan lays inside the object `id` (one the
    /// route did not write: a frozen fill, a locked object) for the thread arriving at `entry`, as the metro
    /// reads travel (planMeasure `isTravel`): each stretch of steps into points flagged TRAVEL, as polylines;
    /// the step from `entry` into a first point flagged TRAVEL too. The object begins where the plan begins
    /// it after an object that ended at `entry` (the start hint on the half-millimetre grid, `plan`). Empty:
    /// none. `None`: no such object, or hidden.
    pub fn object_travel(&mut self, doc: &Document, id: &str, entry: Option<Point>) -> Option<Vec<Vec<Point>>> {
        let obj = doc.objects.iter().find(|o| o.id == id && o.visible)?;
        let near = match (obj.start, entry) {
            (None, Some(p)) if starts_near(&obj.stitch) => Some(pt((p.x * 2.0).round() / 2.0, (p.y * 2.0).round() / 2.0)),
            _ => None,
        };
        let runs: Vec<Run> = self.runs_for(obj, doc, near).into_iter().filter(|r| !r.is_empty()).collect();
        Some(travel_lines(&runs, entry))
    }

    /// NOVAstitch (module 0, contract rev 2469, with r): the needle points between the ends of each way sewn straight
    /// from one object to the next (`ways`), as the plan sews them, for the optimizer's judge. The shape is that of the
    /// visible objects of `doc`, each sewn on its own. `step`: the longest stitch, `None` for a join's; a passage's own
    /// length for the straight stretches between two of its nodes.
    pub fn join_points(&mut self, doc: &Document, ways: &[(Point, Point)], step: Option<f64>) -> Vec<Vec<Point>> {
        let mut sewn: Option<Sewn> = None;
        let mut out = Vec::new();
        for &(a, b) in ways {
            out.push(crate::sewn::between(a, b, step.unwrap_or(crate::sewn::JOIN_STITCH), |q| {
                sewn.get_or_insert_with(|| {
                    let runs: Vec<(usize, Vec<Run>)> = (0..doc.objects.len()).filter(|&i| doc.objects[i].visible).map(|i| (i, self.runs_for(&doc.objects[i], doc, None))).collect();
                    Sewn::new(runs.iter().map(|(i, r)| (&doc.objects[*i], r.as_slice())))
                })
                .holds(q)
            }));
        }
        out
    }

    /// NOVAstitch (module 0, B61 cause 7, contract rev 2443, 2445 and 2447, with r): the object `id` as the plan
    /// sews it when the thread arrives from `entry`: its first and last points, and its ways from one run to the
    /// next that are cut or longer than the sew-through length. `entry` is where the object before it ended (its
    /// last stitch, before any lock, also after a trim or a colour change), the point `object_travel` takes too.
    /// Nothing else is sewn: a way that only an object sewn after it covers is `cut`, and not `fixed`.
    /// `None`: no such object, hidden, or nothing sewn.
    pub fn object_trims(&mut self, doc: &Document, id: &str, entry: Option<Point>) -> Option<ObjectTrims> {
        let i = doc.objects.iter().position(|o| o.id == id && o.visible)?;
        let obj = &doc.objects[i];
        let near = match (obj.start, entry) {
            (None, Some(p)) if starts_near(&obj.stitch) => Some(pt((p.x * 2.0).round() / 2.0, (p.y * 2.0).round() / 2.0)),
            _ => None,
        };
        let runs: Vec<Run> = self.runs_for(obj, doc, near).into_iter().filter(|r| !r.is_empty()).collect();
        let plan = assemble(doc, &[(i, runs.clone())]);
        // where the thread lands after each cut of the plan
        let mut landed: Vec<Point> = Vec::new();
        let mut cutting = false;
        for s in &plan.stitches {
            if s.flags & (flags::TRIM | flags::STOP | flags::COLOR_CHANGE) != 0 {
                cutting = true;
            } else if std::mem::take(&mut cutting) {
                landed.push(pt(s.x, s.y));
            }
        }
        let limit = obj.min_jump.unwrap_or(doc.machine.trim_distance).max(0.0);
        let command = |r: &Run| r.len() == 1 && r[0].1 & (flags::STOP | flags::COLOR_CHANGE) != 0;
        let mut landed = landed.into_iter().peekable();
        let mut out: Option<ObjectTrims> = None;
        // a stop or a colour change of the object's own phases before the next run
        let mut phase = false;
        for run in &runs {
            if command(run) {
                phase = true;
                continue;
            }
            let (from_here, to_here) = (run[0].0, run[run.len() - 1].0);
            match out.as_mut() {
                None => out = Some(ObjectTrims { first: from_here, last: to_here, gaps: Vec::new() }),
                Some(t) => {
                    let gap = t.last.dist(from_here);
                    let cut = phase || landed.peek().is_some_and(|q| q.dist(from_here) < 1e-6);
                    if cut {
                        landed.next();
                    }
                    if cut || gap > doc.machine.sew_through {
                        let fixed = cut && (phase || gap > limit || obj.min_jump.is_some());
                        t.gaps.push(ObjectGap { from: t.last, to: from_here, cut, fixed });
                    }
                    t.last = to_here;
                }
            }
            phase = false;
        }
        out
    }

    /// NOVAstitch (module 0, B11 cause 3c, with r; B28, B29): the cover of a visit of the column `col_id` from
    /// `from` to `to` as the plan lays it, for r's judge (wasm `visitShape`): the column's copy with that span
    /// (underlay «column» for the first visit, `first`, else none) and `visitOf`, as the route writes it, sewn
    /// as the plan sews it for the thread arriving at `entry` and leaving for `exit` (`generate_linked`: begun
    /// on the rail the thread comes from, ended on its last row towards the exit). Its points in the plan's
    /// order without underlay, travel, ties and commands (what the metro's `shapesOf` reads). `None`: no such
    /// column, not a satin, or nothing sewn.
    pub fn visit_shape(&mut self, doc: &Document, col_id: &str, from: Point, to: Point, entry: Option<Point>, exit: Option<Point>, first: bool) -> Option<Vec<Point>> {
        let col = doc.objects.iter().find(|o| o.id == col_id)?;
        if !matches!(col.stitch, StitchParams::Satin(_)) {
            return None;
        }
        let mut v = col.clone();
        v.span = Some(crate::model::Span {
            from: [from.x, from.y],
            to: [to.x, to.y],
            underlay: if first { crate::model::SpanUnderlay::Column } else { crate::model::SpanUnderlay::None },
            sparse: false,
            from_pairs: 0,
            to_pairs: 0,
            from_at: None,
            to_at: None,
            covered: None,
        });
        v.visit_of = Some(col_id.to_string());
        let ends = (entry.is_some() || exit.is_some()).then_some((entry, exit, None));
        let runs = self.runs_linked(&v, doc, None, ends);
        let skip = crate::plan::flags::UNDERLAY | crate::plan::flags::TRAVEL | crate::plan::flags::TIE | crate::plan::flags::COMMANDS;
        let pts: Vec<Point> = runs.iter().flatten().filter(|q| q.1 & skip == 0).map(|q| q.0).collect();
        (!pts.is_empty()).then_some(pts)
    }

    /// Runs of one object as drawn (without design options).
    pub fn object_runs(&mut self, doc: &Document, index: usize) -> Vec<Run> {
        let obj = &doc.objects[index];
        // NOVAstitch (module 0, contract rev 2185–2186): a passage along a line, in the line's holes
        // (the line as drawn, without the plan's hints)
        if let Some(link) = stitches::along::link_of(obj) {
            if let Some((_, line)) = stitches::along::line_of(&doc.objects, link).filter(|(j, _)| *j != index) {
                let line_runs = self.runs_for(line, doc, None);
                if let Some(run) = stitches::along::along_holes(link, &line_runs) {
                    return vec![run];
                }
            }
        }
        self.runs_for(obj, doc, None)
    }

    pub fn plan(&mut self, doc: &Document) -> StitchPlan {
        crate::prof!("plan");
        // NOVAstitch (module 0, contract rev 1887-1888): a satin a join only leaves (no join
        // reaches it) is turned to end where the next object starts, but only when the way
        // to its new start adds no trim and leaves nothing in view; else it keeps the
        // orientation it had (its start near where the object before it ended)
        let (turned, leaving) = self.plan_keeping(doc, &[]);
        if leaving.is_empty() {
            return turned;
        }
        let (kept, _) = self.plan_keeping(doc, &leaving);
        let worse = |plan: &StitchPlan, i: usize| plan.links.iter().find(|c| c.to == i as u32).is_some_and(|c| c.kind == ConnectionKind::Trim || c.visible);
        let keep: Vec<usize> = leaving.into_iter().filter(|&i| worse(&turned, i) && !worse(&kept, i)).collect();
        if keep.is_empty() {
            turned
        } else {
            self.plan_keeping(doc, &keep).0
        }
    }

    /// The plan, with the satins of `keep` that a join only leaves oriented as before;
    /// and the satins a join only leaves.
    fn plan_keeping(&mut self, doc: &Document, keep: &[usize]) -> (StitchPlan, Vec<usize>) {
        let mut leaving: Vec<usize> = Vec::new();
        let mut items: Vec<(usize, Vec<Run>)> = Vec::new();
        // where the previous object ended: an object without a start point
        // begins as near to it as it can (Ink/Stitch passes every element the
        // previous stitch) — shorter jumps, fewer trims. Snapped to half a
        // millimetre, so small edits upstream keep the cached stitches.
        let mut prev: Option<Point> = None;
        // NOVAstitch (module 0, contract rev 1887): the object sewn last
        let mut prev_obj: Option<usize> = None;
        // the object sewn last was a satin turned to end where this one starts
        let mut after_exit = false;
        // NOVAstitch (module 0, contract rev 2185–2186, 2194): passages sewn in the holes of a line
        // (`Object::along`): the lines they name, their runs once sewn in this plan, and the passages
        // waiting for a line sewn after them (item, passage, line). A passage before its line is sewn
        // on its own path first (where it ends is the hint for what follows), then put in the line's
        // holes once the line is sewn; a passage after its line, at once.
        let lines: Vec<usize> = doc
            .objects
            .iter()
            .enumerate()
            .filter_map(|(i, o)| stitches::along::link_of(o).and_then(|l| stitches::along::line_of(&doc.objects, l)).map(|(j, _)| j).filter(|&j| j != i))
            .collect();
        let mut line_runs: HashMap<usize, Vec<Run>> = HashMap::new();
        let mut waiting: Vec<(usize, usize, usize)> = Vec::new();
        for i in 0..doc.objects.len() {
            if !doc.objects[i].visible {
                continue;
            }
            // NOVAstitch (module 0, contract rev 2050): every object is sewn whole, «Remove hidden stitching»
            // (removeOverlaps and its settings) is read and ignored
            let obj = &doc.objects[i];
            // NOVAstitch («b parte 3»): the automatic start is a hint apart, not the object's start,
            // so only a start the user set asks for the new start rules
            let near = match (obj.start, prev) {
                // NOVAstitch (module 0): after a satin that ended where this object starts, the
                // exact point (a link shorter than the half millimetre would start at its wrong end)
                (None, Some(p)) if starts_near(&obj.stitch) && after_exit => Some(p),
                (None, Some(p)) if starts_near(&obj.stitch) => Some(pt((p.x * 2.0).round() / 2.0, (p.y * 2.0).round() / 2.0)),
                _ => None,
            };
            let ends = linked_ends(doc, i, obj, prev_obj.map(|j| &doc.objects[j]), prev).map(|(entry, exit)| {
                if entry.is_none() && exit.is_some() {
                    leaving.push(i);
                }
                // kept as before: started near where the object before it ended
                (entry, exit, if entry.is_none() && keep.contains(&i) { near } else { None })
            });
            let mut runs: Vec<Run> = self.runs_linked(obj, doc, near, ends).into_iter().filter(|r| !r.is_empty()).collect();
            let link = stitches::along::link_of(obj).and_then(|l| stitches::along::line_of(&doc.objects, l).map(|(j, _)| (l, j))).filter(|(_, j)| *j != i);
            let mut wait_for = None;
            if let Some((l, j)) = link {
                match line_runs.get(&j) {
                    Some(lr) => {
                        if let Some(run) = stitches::along::along_holes(l, lr) {
                            runs = vec![run];
                        }
                    }
                    None if j > i => wait_for = Some(j),
                    None => {}
                }
            }
            if let Some(&(q, _)) = runs.last().and_then(|r| r.last()) {
                prev = Some(q);
            }
            if lines.contains(&i) {
                line_runs.insert(i, runs.clone());
                for &(k, oi, _) in waiting.iter().filter(|w| w.2 == i) {
                    if let Some(run) = doc.objects[oi].along.as_ref().and_then(|l| stitches::along::along_holes(l, &runs)) {
                        items[k].1 = vec![run];
                    }
                }
            }
            if !runs.is_empty() {
                after_exit = matches!(ends, Some((_, Some(_), _)));
                prev_obj = Some(i);
                if let Some(j) = wait_for {
                    waiting.push((items.len(), i, j));
                }
                items.push((i, runs));
            }
        }
        one_stitch_passages(doc, &mut items);
        // first the basting (holding fabric and stabiliser), then the
        // knockdown (flattening the nap) — both in the knockdown's colour
        // when there is one
        crate::prof!("plan: basting/knockdown/assemble");
        let mut prefix = basting_runs(doc, &items);
        let basting = prefix.iter().filter(|r| !r.is_empty()).count();
        let knock = knockdown_runs(doc, &items);
        let thread = (!knock.is_empty()).then(|| knockdown_thread(doc));
        prefix.extend(knock);
        (assemble_basted(doc, &items, &prefix, thread, basting), leaving)
    }
}

/// NOVAstitch (module 0, contract rev 2469, with r): in the optimizer's passages, one stitch up to 5 mm on a straight
/// stretch whose needle points would fall on bare fabric (`sewn::passage`). Here, not where the running stitch is made:
/// only the plan knows the other objects.
fn one_stitch_passages(doc: &Document, items: &mut [(usize, Vec<Run>)]) {
    let mut changed: Vec<(usize, Run)> = Vec::new();
    {
        let mut sewn: Option<Sewn> = None;
        let items = &*items;
        for (k, (i, runs)) in items.iter().enumerate() {
            let [run] = runs.as_slice() else { continue };
            let shape = |q: Point| sewn.get_or_insert_with(|| Sewn::new(items.iter().map(|(i, runs)| (&doc.objects[*i], runs.as_slice())))).holds(q);
            if let Some(run) = crate::sewn::passage(&doc.objects[*i], run, shape) {
                changed.push((k, run));
            }
        }
    }
    for (k, run) in changed {
        items[k].1 = vec![run];
    }
}

/// NOVAstitch (module 0, contract rev 1887 «Il satin parte dove arriva il collegamento»):
/// where a satin reached by a join starts (the last stitch of the object before it, which
/// joins it) and where it ends (where the object it joins starts). `None` for anything
/// else: an object that is not a satin, a satin with the user's S or E or on foam, a satin
/// no join reaches (no link, a jump, a trim, a stop, another thread): those
/// are sewn as before.
fn linked_ends(doc: &Document, i: usize, obj: &Object, before: Option<&Object>, prev: Option<Point>) -> Option<(Option<Point>, Option<Point>)> {
    // a join sewn through: nothing cuts the thread between the two
    // (contract rev 1891: a forced lock no longer stops a join from sewing through)
    let joins = |a: &Object, b: &Object| a.link == Some(ObjectLink::Join) && !a.trim_after && !a.stop_after && a.thread == b.thread;
    let StitchParams::Satin(p) = &obj.stitch else { return None };
    if obj.start.is_some() || obj.end.is_some() || p.foam.is_some() {
        return None;
    }
    let entry = prev.filter(|_| before.is_some_and(|b| joins(b, obj))).map(|q| crate::stitches::satin::onto_column(&obj.paths, p, q).unwrap_or(q));
    let exit = {
        doc.objects.iter().skip(i + 1).find(|o| o.visible).filter(|next| joins(obj, next)).and_then(|next| {
            // where the next object may start: its S; a satin's ends; a path's ends (any node of a closed one)
            let starts: Vec<Point> = match (next.start, &next.stitch) {
                // NOVAstitch (module 0, contract rev 2326, point c, with r): a visit (`span`) begins at its
                // own first stitch, as it is sewn, wherever its S: not at a head of the column
                // Only a visit of the same column (b's bench, #496: a visit of another column begins where
                // the two columns meet, on the cover just sewn: the step to it crossed that cover)
                (_, StitchParams::Satin(q)) if same_column_visit(obj, next) => next
                    .span
                    .as_ref()
                    .and_then(|sp| crate::stitches::satin::visit_ends(&next.paths, q, &sewn_profile(doc, next), Point::from_arr(sp.from), Point::from_arr(sp.to), sp.underlay, reach(doc, next, sp)))
                    // NOVAstitch (module 0, contract rev 2326 point c, Architect 22/12): also its first
                    // stitch turned, when it may turn (`satin_span_entered` turns it for this entry)
                    .map(|e| if e.can_turn && next.start.is_none() && next.end.is_none() { vec![e.as_is, e.turned] } else { vec![e.as_is] })
                    .or_else(|| next.span.map(|sp| vec![Point::from_arr(sp.from)]))
                    .unwrap_or_default(),
                (Some(s), _) => vec![Point::from_arr(s)],
                (None, StitchParams::Satin(q)) => crate::stitches::satin::column_ends(&next.paths, q).map(|(a, b)| vec![a, b]).unwrap_or_default(),
                _ => next
                    .paths
                    .iter()
                    .find(|sp| !sp.nodes.is_empty())
                    .map(|sp| {
                        let pts: Vec<Point> = sp.nodes.iter().map(|n| n.point()).collect();
                        if sp.closed { pts } else { vec![pts[0], pts[pts.len() - 1]] }
                    })
                    .unwrap_or_default(),
            };
            // NOVAstitch (module 0, contract rev 2326 point c, Architect 22/12): a visit before a visit (both
            // on the column): the start nearest where this one's cover ends (turned for its entry as
            // `satin_span_entered` turns it), not the nearest the column (both are on it)
            let last = same_column_visit(obj, next).then(|| visit_last(doc, obj, entry)).flatten();
            // the one nearest the column, on the column
            let on = starts
                .into_iter()
                .filter_map(|s| crate::stitches::satin::onto_column(&obj.paths, p, s).map(|on| (last.map_or(on.dist(s), |l| l.dist(s)), on, s)))
                .min_by(|a, b| a.0.partial_cmp(&b.0).unwrap());
            // NOVAstitch (module 0, contract rev 1908–1911): a visit ends on its last row towards
            // where the next one leaves, on whichever side of the column that is: the point itself
            if obj.span.is_some() { on.map(|x| x.2) } else { on.map(|x| x.1) }
        })
    };
    (entry.is_some() || exit.is_some()).then_some((entry, exit))
}

/// NOVAstitch (module 0, contract rev 2646, board B196): the part of the column of the visit `obj` that all its visits
/// cover (`satin::covered_part`), for the one that sews the column's underlay. `None`: another object, or no end left short.
fn covered(doc: &Document, obj: &Object) -> Option<(f64, f64)> {
    let (StitchParams::Satin(p), Some(sp), Some(of)) = (&obj.stitch, &obj.span, &obj.visit_of) else { return None };
    if sp.sparse || sp.underlay != crate::model::SpanUnderlay::Column {
        return None;
    }
    let visits: Vec<crate::model::Span> = doc.objects.iter().filter(|o| o.visible && o.visit_of.as_ref() == Some(of)).filter_map(|o| o.span).filter(|s| !s.sparse).collect();
    if visits.iter().all(|s| s.from_pairs == 0 && s.to_pairs == 0) {
        return None;
    }
    crate::stitches::satin::covered_part(&obj.paths, p, &visits)
}

/// What the visit `obj` has besides its two points, as the plan sews it.
fn reach(doc: &Document, obj: &Object, sp: &crate::model::Span) -> crate::stitches::satin::Reach {
    crate::stitches::satin::Reach { covered: covered(doc, obj), ..crate::stitches::satin::Reach::of(sp) }
}

/// NOVAstitch (module 0, contract rev 2326 point c): `next` is a visit (not sparse) of the column `obj`
/// is a visit of.
fn same_column_visit(obj: &Object, next: &Object) -> bool {
    next.span.is_some_and(|sp| !sp.sparse) && obj.visit_of.is_some() && next.visit_of == obj.visit_of
}

/// NOVAstitch (module 0, contract rev 2326 point c, Architect 22/12): where the visit `obj` ends its
/// cover, as it is or turned for `entry` (the rule of `satin_span_entered`, without its check on the
/// exit, which is what this finds). `None`: not a satin visit, or sparse.
fn visit_last(doc: &Document, obj: &Object, entry: Option<Point>) -> Option<Point> {
    let (StitchParams::Satin(p), Some(sp)) = (&obj.stitch, &obj.span) else { return None };
    if sp.sparse {
        return None;
    }
    let e = crate::stitches::satin::visit_ends(&obj.paths, p, &sewn_profile(doc, obj), Point::from_arr(sp.from), Point::from_arr(sp.to), sp.underlay, reach(doc, obj, sp))?;
    let width = e.as_is.dist(e.turned);
    let turns = e.can_turn && entry.is_some_and(|en| en.dist(e.turned) < en.dist(e.as_is) && en.dist(e.turned) < crate::stitches::satin::ENTRY_TURN * width);
    if turns { e.last_turned } else { e.last_as_is }
}

/// NOVAstitch (module 0, contract rev 2326 point c, r 22/12): the last point of the visit `id` as the plan
/// sews it for the thread arriving at `entry` and leaving for `exit` (each `None`: no join there), as
/// `stitches::generate_linked` does: begun on the rail the thread comes from (`satin_span_entered`), then
/// ended on its last row towards the exit (`end_on_last_row`). The step from there to `exit` is the
/// plan's connection. A sparse copy: its own last point. `None`: not a satin visit, or nothing sewn.
pub fn visit_end(doc: &Document, id: &str, entry: Option<Point>, exit: Option<Point>) -> Option<Point> {
    use crate::stitches::satin;
    let obj = doc.objects.iter().find(|o| o.id == id)?;
    // NOVAstitch (module 0, B11 cause 3b, with r): a sparse copy ends on its own last point (rev 2117)
    if let Some((_, last)) = sparse_ends(doc, obj) {
        return Some(last);
    }
    let (StitchParams::Satin(p), Some(sp)) = (&obj.stitch, &obj.span) else { return None };
    if sp.sparse {
        return None;
    }
    let profile = sewn_profile(doc, obj);
    let (from, to) = (Point::from_arr(sp.from), Point::from_arr(sp.to));
    let entered = entry.filter(|_| obj.start.is_none() && obj.end.is_none()).and_then(|en| satin::satin_span_entered(&obj.paths, p, &profile, from, to, sp.underlay, en, exit, reach(doc, obj, sp)));
    let mut run = entered.or_else(|| satin::satin_span_reaching(&obj.paths, p, &profile, from, to, sp.underlay, false, reach(doc, obj, sp)))?;
    if let Some(e) = exit {
        satin::end_on_last_row(&mut run, e, p);
    }
    run.last().map(|q| q.0)
}

/// NOVAstitch (module 0, B11 causes 4 and 5): the travel of an object's runs as the metro reads it: each
/// stretch of steps into points flagged TRAVEL (the first point of the first run from `entry`; a later run
/// begins after a connection of the plan, not travel), as polylines.
fn travel_lines(runs: &[Run], entry: Option<Point>) -> Vec<Vec<Point>> {
    let mut out: Vec<Vec<Point>> = Vec::new();
    for (k, run) in runs.iter().enumerate() {
        let mut prev = if k == 0 { entry } else { None };
        let mut open = false;
        for &(q, f) in run {
            match (f & crate::plan::flags::TRAVEL != 0, prev) {
                (true, Some(a)) if a.dist(q) > 1e-9 => {
                    if open {
                        out.last_mut().expect("an open stretch").push(q);
                    } else {
                        out.push(vec![a, q]);
                        open = true;
                    }
                }
                (true, _) => {}
                (false, _) => open = false,
            }
            prev = Some(q);
        }
    }
    out
}

/// NOVAstitch (module 0, B61 cause 7, with r): an object's ends and its ways between runs (`Engine::object_trims`).
#[derive(Clone, Debug, PartialEq)]
pub struct ObjectTrims {
    pub first: Point,
    pub last: Point,
    pub gaps: Vec<ObjectGap>,
}

/// A way inside an object, from the last point of a run to the first of the next: whether the plan cuts it with
/// nothing sewn after the object, and whether it cuts it whatever is sewn after (a stop or a colour change of the
/// object's own phases, or a way longer than its limit: what covers it does not count).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ObjectGap {
    pub from: Point,
    pub to: Point,
    pub cut: bool,
    pub fixed: bool,
}

/// Stitch types that start where they are told (running, satins, fills).
fn starts_near(st: &StitchParams) -> bool {
    // NOVAstitch (module 0, Architect after PR B, 16/12): the layered 3D too, so it begins at the
    // head nearest the thread (`layered3d::layered_from`)
    matches!(st, StitchParams::Running(_) | StitchParams::Satin(_) | StitchParams::Fill(_) | StitchParams::Layered3d(_))
}

/// NOVAstitch (module m, board B181): the spacing (mm) the object `id` is sewn at, as the stitches use it: a satin's
/// `spacing`, a fill's `row_spacing`, times the profile it is sewn with (`sewn_profile`: the fabric, the thread, the
/// thread its values were written for), and the same smallest value (0.1 mm). None: no such object, or another stitch.
pub fn sewn_spacing_of(doc: &Document, id: &str) -> Option<f64> {
    let obj = doc.objects.iter().find(|o| o.id == id)?;
    let d = sewn_profile(doc, obj).density_scale;
    match &obj.stitch {
        StitchParams::Satin(p) => Some((p.spacing * d).max(0.1)),
        StitchParams::Fill(p) => Some((p.row_spacing * d).max(0.1)),
        _ => None,
    }
}

/// NOVAstitch (module 0, contract rev 2326 point c): the fabric profile an object is sewn with (as
/// `runs_linked`: the fabric, the thread's weight, knockdown).
fn sewn_profile(doc: &Document, obj: &Object) -> crate::model::FabricProfile {
    let mut profile = doc.fabric.profile();
    profile.density_scale *= crate::model::sewn_scale_of(doc, obj);
    profile.knockdown = doc.options.knockdown;
    profile
}

/// NOVAstitch (module 0, contract rev 2326 point c, with r): the ends of the visit `id` as it is sewn
/// (`satin::visit_ends`), for r's judge (wasm `visitStarts`); a sparse copy (`span.sparse`, sewn by its own
/// rules): its first and last points, not turned. `None`: no such object, not a satin visit, or nothing sewn. `can_turn` is also
/// false with the user's S or E, which the engine never turns.
pub fn visit_ends(doc: &Document, id: &str) -> Option<crate::stitches::satin::VisitEnds> {
    let obj = doc.objects.iter().find(|o| o.id == id)?;
    // NOVAstitch (module 0, B11 cause 3b, with r): a sparse copy is sewn as it is, whatever the thread: its
    // first and last points (it does not turn, rev 2117)
    if let Some((first, last)) = sparse_ends(doc, obj) {
        return Some(crate::stitches::satin::VisitEnds { as_is: first, turned: first, can_turn: false, last_as_is: Some(last), last_turned: Some(last) });
    }
    let (StitchParams::Satin(p), Some(sp)) = (&obj.stitch, &obj.span) else { return None };
    if sp.sparse {
        return None;
    }
    let mut ends = crate::stitches::satin::visit_ends(&obj.paths, p, &sewn_profile(doc, obj), Point::from_arr(sp.from), Point::from_arr(sp.to), sp.underlay, reach(doc, obj, sp))?;
    ends.can_turn &= obj.start.is_none() && obj.end.is_none();
    Some(ends)
}

/// NOVAstitch (module 0, B11 cause 3b, with r): the first and last points of a sparse copy (`span.sparse`)
/// as the plan sews it (it reads neither entry nor exit: `generate_linked`). `None`: not a sparse copy, or
/// nothing sewn.
fn sparse_ends(doc: &Document, obj: &Object) -> Option<(Point, Point)> {
    obj.span.as_ref().filter(|sp| sp.sparse)?;
    let runs = stitches::generate(obj, &sewn_profile(doc, obj));
    let first = runs.iter().find_map(|r| r.first())?.0;
    let last = runs.iter().rev().find_map(|r| r.last())?.0;
    Some((first, last))
}

/// The knockdown's thread: its colour, else the fabric's (a light neutral).
fn knockdown_thread(doc: &Document) -> Thread {
    let c = doc.options.knockdown_color.trim();
    let color = if c.starts_with('#') && c.len() == 7 { c.to_string() } else { "#f4f1ea".to_string() };
    Thread { id: "knockdown".into(), name: "Knockdown".into(), color, brand: String::new(), code: String::new(), weight: None, yarn: None }
}

/// Knockdown (laydown stitch): a light net over the area of the whole
/// design, reaching `knockdown_offset` beyond it, sewn before everything else
/// to flatten the nap of towels, fleece and fur. One layer, or two crossing at
/// 90° (the usual angle for the second); long stitches at a wide spacing.
fn knockdown_runs(doc: &Document, items: &[(usize, Vec<Run>)]) -> Vec<Run> {
    let o = &doc.options;
    if !o.knockdown || items.is_empty() {
        return vec![];
    }
    let covers: Vec<Cover> = items.iter().flat_map(|(i, _)| object_cover(&doc.objects[*i])).collect();
    let b = crate::region::covers_bounds(&covers);
    let res = ((b.width().max(b.height()) + 2.0 * o.knockdown_offset) / 1500.0).clamp(0.05, 0.3);
    let all = outline(&covers, o.knockdown_offset.max(0.0), res);
    // without holes: only the outer boundaries (the net goes over counters and gaps)
    let rings: Vec<Ring> = if o.knockdown_holes {
        all
    } else {
        all.iter().filter(|r| !all.iter().any(|q| !std::ptr::eq(*r, q) && point_in_ring(r[0], q))).cloned().collect()
    };
    if rings.is_empty() {
        return vec![];
    }
    let (spacing, len) = (o.knockdown_spacing.clamp(0.5, 8.0), o.knockdown_length.clamp(1.0, 10.0));
    let mut runs: Vec<Run> = Vec::new();
    for k in 0..o.knockdown_layers.clamp(1, 2) {
        let from = runs.last().and_then(|r| r.last()).map(|x| x.0);
        runs.extend(crate::stitches::fill::tatami(&rings, o.knockdown_angle + 90.0 * k as f64, spacing, 0.0, false, len, 2, 0.0, 3.0, from, None, None, 0));
    }
    crate::stitches::fill::chain(&rings, runs, 3.0, 0)
}

/// Basting stitched before the design (box or contour around it).
fn basting_runs(doc: &Document, items: &[(usize, Vec<Run>)]) -> Vec<Run> {
    let o = &doc.options;
    let len = o.basting_length.max(1.0);
    let rings: Vec<Ring> = match o.basting {
        Basting::None => return vec![],
        Basting::Box => {
            let mut b = Rect::EMPTY;
            for (_, runs) in items {
                for r in runs {
                    for (p, _) in r {
                        b.include(*p);
                    }
                }
            }
            if b.is_empty() {
                return vec![];
            }
            let m = o.basting_margin.max(0.0);
            vec![vec![
                Point { x: b.min_x - m, y: b.min_y - m },
                Point { x: b.max_x + m, y: b.min_y - m },
                Point { x: b.max_x + m, y: b.max_y + m },
                Point { x: b.min_x - m, y: b.max_y + m },
            ]]
        }
        Basting::Contour => {
            let covers: Vec<Cover> = items.iter().flat_map(|(i, _)| object_cover(&doc.objects[*i])).collect();
            let b = crate::region::covers_bounds(&covers);
            let res = ((b.width().max(b.height()) + 2.0 * o.basting_margin) / 1500.0).clamp(0.05, 0.3);
            let rings = outline(&covers, o.basting_margin.max(0.5), res);
            // only the outer boundaries
            rings.iter().filter(|r| !rings.iter().any(|q| !std::ptr::eq(*r, q) && point_in_ring(r[0], q))).cloned().collect()
        }
    };
    rings
        .iter()
        .filter(|r| r.len() >= 3)
        .map(|r| {
            let mut pts = r.clone();
            pts.push(r[0]);
            running_stitch(&pts, len, 0.2).into_iter().map(|p| (p, 0u8)).collect()
        })
        .collect()
}


// A connecting stitch between two objects (a gap up to the trim distance, sewn
// through) is trimmed instead when it stays visible over the machine's
// `sew_through` (NOVAstitch, contract rev 1891: 3 mm by default; Filum's
// VISIBLE_CONNECTION, 2 mm fixed: commercial auto-trim cuts from 2 mm,
// Ink/Stitch sews up to 3 mm).
/// Visible: a stretch longer than this that nothing sewn later lies within
/// `COVERED_WITHIN` of.
const VISIBLE_STRETCH: f64 = 1.0;
const COVERED_WITHIN: f64 = 0.45;

/// The stitches still to be sewn (every run of the design, in sewing
/// order), indexed by grid cell on first use: does a connecting stitch end
/// up under them?
struct Ahead<'a> {
    runs: Vec<&'a Run>,
    grid: Option<crate::geom::CellMap<Vec<(u32, Point, Point)>>>,
}

impl Ahead<'_> {
    const CELL: f64 = 1.0;

    fn grid(&mut self) -> &crate::geom::CellMap<Vec<(u32, Point, Point)>> {
        let runs = &self.runs;
        self.grid.get_or_insert_with(|| {
            let mut g: crate::geom::CellMap<Vec<(u32, Point, Point)>> = Default::default();
            for (k, run) in runs.iter().enumerate() {
                for w in run.windows(2) {
                    let (a, b) = (w[0].0, w[1].0);
                    let (lo, hi) = (pt(a.x.min(b.x), a.y.min(b.y)), pt(a.x.max(b.x), a.y.max(b.y)));
                    for y in (lo.y / Self::CELL).floor() as i64..=(hi.y / Self::CELL).floor() as i64 {
                        for x in (lo.x / Self::CELL).floor() as i64..=(hi.x / Self::CELL).floor() as i64 {
                            g.entry((x, y)).or_default().push((k as u32, a, b));
                        }
                    }
                }
            }
            g
        })
    }

    /// Does the stitch `a → b`, sewn before run `next`, stay visible: a
    /// stretch of it longer than `VISIBLE_STRETCH` that no stitch of run
    /// `next` or later lies on?
    fn visible(&mut self, a: Point, b: Point, next: usize) -> bool {
        let grid = self.grid();
        let near = |p: Point| {
            let (kx, ky) = ((p.x / Self::CELL).floor() as i64, (p.y / Self::CELL).floor() as i64);
            (ky - 1..=ky + 1).any(|y| {
                (kx - 1..=kx + 1).any(|x| grid.get(&(x, y)).is_some_and(|v| v.iter().any(|&(k, s0, s1)| k as usize >= next && seg_dist(p, s0, s1) < COVERED_WITHIN)))
            })
        };
        let len = a.dist(b);
        let n = (len / 0.2).ceil().max(1.0) as usize;
        let step = len / n as f64;
        let mut open = 0.0;
        for k in 0..=n {
            if near(a + (b - a) * (k as f64 / n as f64)) {
                open = 0.0;
            } else {
                open += step;
                if open > VISIBLE_STRETCH {
                    return true;
                }
            }
        }
        false
    }
}

fn seg_dist(p: Point, a: Point, b: Point) -> f64 {
    let d = b - a;
    let l2 = d.length_sq();
    let t = if l2 < 1e-12 { 0.0 } else { ((p - a).dot(d) / l2).clamp(0.0, 1.0) };
    (a + d * t).dist(p)
}

fn fallback_thread(i: usize) -> Thread {
    Thread { id: format!("auto{i}"), name: "Black".into(), color: "#1c1c1c".into(), brand: String::new(), code: String::new(), weight: None, yarn: None }
}

/// NOVAstitch (module 0, B60): the stitches of a satin's end its lock looks at, at most.
const COLUMN_STITCHES: usize = 200;

/// A stitch of a satin's cover: no command, lock, underlay or travel.
fn on_cover(f: u8) -> bool {
    f & (flags::COMMANDS | flags::TIE | flags::UNDERLAY | flags::TRAVEL) == 0
}

/// Machine-level stitch list under construction.
struct Builder<'a> {
    m: &'a MachineSettings,
    out: Vec<Stitch>,
    pos: Option<Point>,
    needs_tie_in: bool,
    /// Where the object being sewn is locked (its `ties`), and the one sewn before.
    ties: Ties,
    prev_ties: Ties,
    /// The object's own lock stitches (what it leaves out: the machine's),
    /// and those of the object sewn before (its tie-off is its own).
    lock: LockOverride,
    prev_lock: LockOverride,
    /// NOVAstitch (module 0, B60): the object being sewn, and the one sewn before, is a satin.
    satin: bool,
    prev_satin: bool,
    /// The object the last stitches belong to (its tie-off is its own).
    last_obj: u32,
    /// The current object's minimum stitch and jump (mm), and the jump
    /// limit of the object sewn last: a longer gap after it is locked and trimmed.
    min_stitch: f64,
    min_jump: f64,
    last_min_jump: f64,
    /// The current object's and the last object's jump limit were set on the
    /// object (they win over the visible-connection trim).
    min_jump_set: bool,
    last_min_jump_set: bool,
    /// NOVAstitch (contract rev 2553): the current object's lettering, and that of the object sewn last.
    lettering: Option<&'a crate::model::Lettering>,
    last_lettering: Option<&'a crate::model::Lettering>,
    /// The runs still to come, and the index among them of the run being sewn.
    ahead: Ahead<'a>,
    at: usize,
    /// NOVAstitch (module 0, contract rev 2469): the design and its stitches, and its sewn shape once a join asks for it.
    doc: &'a Document,
    items: &'a [(usize, Vec<Run>)],
    sewn: Option<Sewn>,
    /// NOVAstitch: the current object's link to the next, and that of the object sewn last.
    link: Option<ObjectLink>,
    last_link: Option<ObjectLink>,
    /// Where the object sewn last ended (before any lock), and what was already
    /// decided after it (a colour change, a trim or stop set by hand, a forced lock).
    end_pos: Option<Point>,
    pending: Option<(ConnectionKind, bool)>,
    /// NOVAstitch (contract rev 1891): the object sewn last was locked by force (its
    /// `force_lock`, Ink/Stitch's force_lock_stitches): the way to the next object was not
    /// chosen by hand, and follows the rule of the connections nobody chose.
    forced: bool,
    /// NOVAstitch (module 0, contract rev 2460): the colour change just written is before or after an appliqué: the
    /// thread is trimmed there too when the way to the next stitch is one the engine trims
    applique_change: bool,
    /// NOVAstitch (rev 1907): the next run starts after a short jump without lock stitches.
    no_tie_in: bool,
    /// The connections between consecutive objects, for the plan.
    links: Vec<Connection>,
}

impl Builder<'_> {
    /// NOVAstitch (the human decision-maker, rev 1988 point 1, rev 2146): the general back-and-forth length (machine
    /// section, base 0.7, presets) is at most 1 mm; an object's own length is used as written.
    fn general_lock_length(&self) -> f64 {
        self.m.lock_length.min(crate::locks::MAX_BACK_FORTH)
    }

    /// NOVAstitch (module 0, B60, contract rev 2446, 2450): the lock of a satin: a shape along the column
    /// (`locks::in_column`), back and forth along `path` when it would be too small; the other styles as anywhere.
    fn shape_in_column(&self, style: crate::model::LockStyle, at: Point, cover: &[Point], path: &[Point], scale: f64, length: f64, end: bool) -> Vec<Point> {
        match crate::locks::in_column(style, at, cover, scale, end) {
            Some(crate::locks::ColumnLock::Shape(p)) => p,
            Some(crate::locks::ColumnLock::BackForth) => crate::locks::lock_points(crate::model::LockStyle::BackForth, path, scale, length, end),
            None => crate::locks::lock_points(style, path, scale, length, end),
        }
    }

    /// The end lock at `at`, along the stitches sewn before it.
    fn tie_off(&mut self, at: Point, o: u32) {
        if !matches!(self.prev_ties, Ties::Both | Ties::End) {
            return;
        }
        // NOVAstitch (module 0, B16, B24–B26): along the object's own last stitches only (Filum took the last 20
        // of the plan, whatever their object: on an object shorter than the lock, a satin serif of a letter, the
        // half stitch went out along the stitch of the object before it, up to 1.4 mm out of the column)
        // (an object of a single stitch, a dot, still along the stitches before it: on them, not in a fixed direction)
        let last = |own: bool| -> Vec<Point> { self.out.iter().rev().filter(|s| s.is_stitch()).take_while(|s| !own || s.object == o).take(20).map(|s| s.pos()).collect() };
        let behind = last(true);
        // NOVAstitch (module 0, B28): a dot whose own stitches all lie within the machine's minimum stitch: the
        // lock went back and forth on them, four needle drops in the same hole. It goes along the stitches sewn
        // just before it (the join that brought the needle there), never past a jump or a trim; with none, on
        // its own stitches as before
        let min = self.m.min_stitch.max(1e-6);
        let behind = if behind.iter().all(|q| q.dist(at) < min) {
            let sewn: Vec<Point> = self.out.iter().rev().take_while(|s| s.is_stitch()).take(20).map(|s| s.pos()).collect();
            if sewn.iter().any(|q| q.dist(at) >= min) {
                sewn
            } else {
                behind
            }
        } else {
            behind
        };
        let behind = if behind.iter().any(|q| q.dist(at) > 1e-6) { behind } else { last(false) };
        let behind = if behind.first().is_some_and(|p| p.dist(at) < 1e-6) { behind } else { std::iter::once(at).chain(behind).collect() };
        let l = self.prev_lock;
        let (style, scale, length) = (l.end.unwrap_or(self.m.lock_end), l.end_scale.unwrap_or(self.m.lock_scale), l.end_length.unwrap_or(self.general_lock_length()));
        // NOVAstitch (module 0, B60, contract rev 2446, 2450): on a satin a shape lock lies along the column
        let points = if self.prev_satin {
            let mut cover: Vec<Point> = self.out.iter().rev().take_while(|s| s.object == o || !s.is_stitch()).filter(|s| on_cover(s.flags)).take(COLUMN_STITCHES).map(|s| s.pos()).collect();
            cover.reverse();
            self.shape_in_column(style, at, &cover, &behind, scale, length, true)
        } else {
            crate::locks::lock_points(style, &behind, scale, length, true)
        };
        for p in points {
            self.out.push(Stitch::new(p, flags::TIE, o));
            // a shape lock (arrow, star…) ends away from the lock point:
            // the trim that follows is where the needle is
            self.pos = Some(p);
        }
    }

    /// The start lock at the run's first point, along the run.
    fn tie_in(&mut self, run: &Run, o: u32) {
        if !matches!(self.ties, Ties::Both | Ties::Start) {
            return;
        }
        let ahead: Vec<Point> = run.iter().take(20).map(|x| x.0).collect();
        let l = self.lock;
        let (style, scale, length) = (l.start.unwrap_or(self.m.lock_start), l.start_scale.unwrap_or(self.m.lock_scale), l.start_length.unwrap_or(self.general_lock_length()));
        let points = if self.satin {
            let cover: Vec<Point> = run.iter().filter(|x| on_cover(x.1)).map(|x| x.0).collect();
            self.shape_in_column(style, run[0].0, &cover, &ahead, scale, length, false)
        } else {
            crate::locks::lock_points(style, &ahead, scale, length, false)
        };
        for p in points {
            if self.out.last().is_some_and(|s| s.pos().dist(p) < 1e-6) {
                continue;
            }
            self.out.push(Stitch::new(p, flags::TIE, o));
        }
    }

    /// Force lock (Ink/Stitch `force_lock_stitches`): lock the end here and the
    /// next start, even though no trim follows.
    fn force_lock(&mut self, o: u32) {
        if let Some(p) = self.pos {
            if self.m.ties {
                self.tie_off(p, o);
            }
            self.needs_tie_in = true;
            self.forced = true;
        }
    }

    /// Tie off and trim (and stop the machine).
    fn cut(&mut self, o: u32, stop: bool, color_change: bool) {
        if let Some(p) = self.pos {
            if self.m.ties && !self.needs_tie_in {
                let owner = self.last_obj;
                self.tie_off(p, owner);
            }
            let p = self.pos.unwrap_or(p);
            // a colour change cuts the thread itself (the machine trims there;
            // Ink/Stitch writes no trim before it): no trim of our own
            // (NOVAstitch, contract rev 2462, decided: the cut is the machine's at every colour change; only one at
            // an appliqué, where the machine may just stop, gets our trim when the way is far: rev 2460, in `run`)
            if !color_change {
                self.out.push(Stitch::new(p, flags::TRIM, o));
            }
            if stop {
                self.out.push(Stitch::new(p, flags::STOP, o));
            }
            if color_change {
                self.out.push(Stitch::new(p, flags::COLOR_CHANGE, o));
            }
        }
        self.needs_tie_in = true;
        self.forced = false;
    }

    /// NOVAstitch (link jump): locked as before a trim, but no trim; the jump and
    /// the next object's start lock follow in `run`.
    fn jump_cut(&mut self) {
        if let Some(p) = self.pos {
            if self.m.ties && !self.needs_tie_in {
                let owner = self.last_obj;
                self.tie_off(p, owner);
            }
        }
        self.needs_tie_in = true;
    }

    /// NOVAstitch link join: running stitches of 2.5 mm at most from `p` to `start`; one stitch up to 5 mm where a
    /// needle point between them would fall on bare fabric (contract rev 2469, `sewn::between`).
    fn join_stitches(&mut self, p: Point, start: Point) {
        let (doc, items) = (self.doc, self.items);
        let sewn = &mut self.sewn;
        let shape = |q: Point| sewn.get_or_insert_with(|| Sewn::new(items.iter().map(|(i, runs)| (&doc.objects[*i], runs.as_slice())))).holds(q);
        for q in crate::sewn::between(p, start, crate::sewn::JOIN_STITCH, shape) {
            self.out.push(Stitch::new(q, 0, self.last_obj));
        }
    }

    /// The length for a trim of the lettering both ends of the way belong to.
    fn trim_over(&self, o: u32) -> Option<f64> {
        let (a, b) = (self.last_lettering?, self.lettering?);
        if o == u32::MAX || a.group != b.group {
            return None;
        }
        b.trim_over
    }

    /// The rule of a connection nobody chose: is the way from `p` to `start` trimmed? Up to
    /// the sew-through length it is sewn; longer, up to the trim distance, it is sewn only
    /// when what is sewn later covers it. NOVAstitch (contract rev 1891): within an object
    /// too (Filum looked only between two objects, with a 3 mm trim distance), so that the
    /// longer trim distance does not leave a visible stitch inside an object.
    fn auto_trims(&mut self, p: Point, start: Point, o: u32) -> bool {
        let gap = p.dist(start);
        // NOVAstitch (contract rev 2553): within a lettering that has its own length, a way up to it is not trimmed, a
        // longer one over nothing is; the object's own minimum jump wins
        if let (Some(over), false) = (self.trim_over(o), self.last_min_jump_set) {
            return gap > over && (gap > self.last_min_jump || self.ahead.visible(p, start, self.at));
        }
        let shows = gap > self.m.sew_through && o != u32::MAX && !self.last_min_jump_set;
        gap > self.last_min_jump || (shows && self.ahead.visible(p, start, self.at))
    }

    /// A connection nobody chose, sewn: NOVAstitch (contract rev 1891, choice A of the
    /// the human decision-maker) — longer than the sew-through length it is sewn in running stitches
    /// of 2.5 mm, as a link join, not as one long stitch under what covers it.
    /// NOVAstitch (contract rev 1906 / 1907): a connection nobody chose between two objects,
    /// that would be trimmed, is a jump without a trim up to `jump_up_to`: locked (as the link
    /// «Jump» chosen by hand) when longer than `jump_lock_over`, without locks when shorter.
    /// Not within an object; also when the object set its own minimum jump (Filum writes one in
    /// every object of a lettering). Returns whether it jumped.
    fn jump_instead_of_trim(&mut self, p: Point, start: Point, between: bool) -> bool {
        let gap = p.dist(start);
        if !between || self.m.jump_up_to <= 0.0 || gap > self.m.jump_up_to {
            return false;
        }
        if gap > self.m.jump_lock_over {
            self.jump_cut();
        } else {
            self.needs_tie_in = true;
            self.no_tie_in = true;
        }
        true
    }

    fn sew_through(&mut self, p: Point, start: Point) {
        if p.dist(start) > self.m.sew_through {
            self.join_stitches(p, start);
        }
    }

    fn run(&mut self, run: &Run, o: u32) {
        let m = self.m;
        let start = run[0].0;
        // a connection between two objects of the design (not within one, not the basting)
        let between = o != self.last_obj && o != u32::MAX && self.last_obj != u32::MAX;
        match self.pos {
            Some(p) => {
                let gap = p.dist(start);
                let from = self.end_pos.unwrap_or(p);
                let decided = self.needs_tie_in;
                // NOVAstitch (module 0, contract rev 2460): a colour change writes no trim (the machine cuts there), but
                // where it is only a stop the thread ran across the appliqués to the next object: the trim before the
                // change, as inside an appliqué (25/11), when the way is one the engine trims
                if std::mem::replace(&mut self.applique_change, false) && between && self.auto_trims(p, start, o) {
                    if let Some(k) = self.out.len().checked_sub(1).filter(|k| self.out[*k].is(flags::COLOR_CHANGE)) {
                        let c = self.out[k];
                        self.out.insert(k, Stitch { flags: flags::TRIM, ..c });
                    }
                }
                let forced = std::mem::replace(&mut self.forced, false) && between;
                let (kind, manual) = match (decided, if between { self.last_link } else { None }) {
                    // NOVAstitch (contract rev 1891): after a forced lock (locked already) a join
                    // still sews through, and a way nobody chose follows their rule: sewn through
                    // when short and covered, else trimmed (no second lock: it is locked)
                    (true, Some(ObjectLink::Join)) if forced => {
                        self.join_stitches(p, start);
                        self.needs_tie_in = false;
                        (ConnectionKind::Sew, true)
                    }
                    (true, None) if forced => {
                        if self.auto_trims(p, start, o) {
                            // forced lock: locked already, so the jump needs no lock of its own
                            if self.jump_instead_of_trim(p, start, between) {
                                (ConnectionKind::Jump, false)
                            } else {
                                self.cut(o, false, false);
                                (ConnectionKind::Trim, false)
                            }
                        } else {
                            self.needs_tie_in = false;
                            self.sew_through(p, start);
                            (ConnectionKind::Sew, false)
                        }
                    }
                    // a colour change, a trim or stop set by hand, a forced lock before a jump
                    // chosen by hand: already done
                    (true, _) => self.pending.unwrap_or((ConnectionKind::Jump, false)),
                    // NOVAstitch link join: sewn through whatever the distance, running
                    // stitches of 2.5 mm, no locks
                    (false, Some(ObjectLink::Join)) => {
                        self.join_stitches(p, start);
                        (ConnectionKind::Sew, true)
                    }
                    // NOVAstitch link jump: locked, a jump, locked; no trim
                    (false, Some(ObjectLink::Jump)) => {
                        self.jump_cut();
                        (ConnectionKind::Jump, true)
                    }
                    (false, None) => {
                        if self.auto_trims(p, start, o) {
                            if self.jump_instead_of_trim(p, start, between) {
                                (ConnectionKind::Jump, false)
                            } else {
                                self.cut(o, false, false);
                                (ConnectionKind::Trim, false)
                            }
                        } else {
                            self.sew_through(p, start);
                            (ConnectionKind::Sew, false)
                        }
                    }
                };
                if between {
                    let visible = from.dist(start) > VISIBLE_STRETCH && self.ahead.visible(from, start, self.at);
                    self.links.push(Connection { from: self.last_obj, to: o, kind, manual, visible, start: [from.x, from.y], end: [start.x, start.y] });
                }
                self.pending = None;
                if self.needs_tie_in && gap > 1e-6 {
                    self.out.push(Stitch::new(start, flags::JUMP, o));
                }
            }
            None => self.out.push(Stitch::new(start, flags::JUMP, o)),
        }
        if self.needs_tie_in {
            self.out.push(Stitch::new(start, 0, o));
            // NOVAstitch (rev 1907): after a short jump without a trim, no lock stitches
            if m.ties && !std::mem::replace(&mut self.no_tie_in, false) {
                self.tie_in(run, o);
            }
            self.needs_tie_in = false;
        }
        let mut last = self.out.iter().rev().find(|s| s.is_stitch()).map(|s| s.pos()).unwrap_or(start);
        let k = run.len();
        for (j, &(q, f)) in run.iter().enumerate() {
            let d = q.dist(last);
            if d < 1e-6 {
                continue;
            }
            // drop too-short stitches that change nothing, but always land
            // on the run's final point and keep every turn (a fill's step to
            // its next row)
            if d < self.min_stitch && j + 1 < k && redundant(last, q, run[j + 1].0) {
                continue;
            }
            self.out.push(Stitch::new(q, f, o));
            last = q;
        }
        self.pos = Some(last);
        self.end_pos = Some(last);
        self.last_obj = o;
        self.last_link = self.link;
        self.last_min_jump = self.min_jump;
        self.last_min_jump_set = self.min_jump_set;
        self.last_lettering = self.lettering;
        self.prev_ties = self.ties;
        self.prev_lock = self.lock;
        self.prev_satin = self.satin;
    }
}

/// Ink/Stitch's own minimum stitch (`filter_duplicate_stitches`): a stitch
/// this short is a duplicate whatever the setting.
const DUPLICATE_STITCH: f64 = 0.1;
/// A short stitch is redundant when the needle passes within this of its
/// end anyway (mm).
const ON_THE_WAY: f64 = 0.05;

/// May the short stitch `last → q` go, sewing `last → next` instead? When it
/// is a duplicate (Ink/Stitch's 0.1 mm), or `q` lies on the way to `next`
/// (a short stitch along a line or a gentle curve). A turn stays: the step
/// from a fill row to the next (0.25 mm at a dense spacing) dropped would
/// start every other row with a slanted stitch — a saw-tooth edge with
/// fabric showing between the rows.
pub(crate) fn redundant(last: Point, q: Point, next: Point) -> bool {
    q.dist(last) <= DUPLICATE_STITCH || seg_dist(q, last, next) < ON_THE_WAY
}

/// Where an object is locked: its `ties`, but manual stitch only when it
/// forces lock stitches (Ink/Stitch: manual stitch places every needle
/// drop itself, locks included).
fn object_ties(obj: &Object) -> Ties {
    match obj.stitch {
        StitchParams::Manual(_) if !obj.force_lock => Ties::None,
        _ => obj.ties,
    }
}

pub fn assemble(doc: &Document, items: &[(usize, Vec<Run>)]) -> StitchPlan {
    assemble_with(doc, items, &[])
}

/// Assemble with `prefix` runs (basting) sewn first in the first colour.
pub fn assemble_with(doc: &Document, items: &[(usize, Vec<Run>)], prefix: &[Run]) -> StitchPlan {
    assemble_prefixed(doc, items, prefix, None)
}

/// Assemble with stitches sewn before the design (basting, knockdown): in
/// `prefix_thread`, or in the first object's thread.
pub fn assemble_prefixed(doc: &Document, items: &[(usize, Vec<Run>)], prefix: &[Run], prefix_thread: Option<Thread>) -> StitchPlan {
    assemble_basted(doc, items, prefix, prefix_thread, 0)
}

/// [`assemble_prefixed`] whose first `basting` prefix runs are the basting:
/// the plan records where it ends.
fn assemble_basted(doc: &Document, items: &[(usize, Vec<Run>)], prefix: &[Run], prefix_thread: Option<Thread>, basting: usize) -> StitchPlan {
    let mut basting_end = None;
    let ahead = Ahead { runs: items.iter().flat_map(|(_, runs)| runs.iter()).collect(), grid: None };
    let mut b = Builder {
        m: &doc.machine,
        out: Vec::new(),
        pos: None,
        needs_tie_in: true,
        ties: Ties::Both,
        prev_ties: Ties::Both,
        lock: LockOverride::default(),
        prev_lock: LockOverride::default(),
        satin: false,
        prev_satin: false,
        last_obj: u32::MAX,
        min_stitch: doc.machine.min_stitch,
        min_jump: doc.machine.trim_distance,
        last_min_jump: doc.machine.trim_distance,
        min_jump_set: false,
        last_min_jump_set: false,
        lettering: None,
        last_lettering: None,
        ahead,
        at: 0,
        doc,
        items,
        sewn: None,
        link: None,
        last_link: None,
        end_pos: None,
        pending: None,
        forced: false,
        applique_change: false,
        no_tie_in: false,
        links: Vec::new(),
    };
    let mut at = 0usize;
    let mut threads: Vec<Thread> = Vec::new();
    // NOVAstitch (module j): the threads the program adds (the appliqué's «Appliqué»)
    let applique = crate::stitches::applique::applique_thread(doc);
    let thread_of = |id: &str, n: usize| if id == applique.id { applique.clone() } else { doc.thread(id).cloned().unwrap_or_else(|| fallback_thread(n)) };
    let mut cur_thread: Option<&str> = None;

    if let (Some((first, _)), false) = (items.first(), prefix.is_empty()) {
        match &prefix_thread {
            // its own colour: a colour change follows before the design
            Some(t) => threads.push(t.clone()),
            None => {
                let t = &doc.objects[*first].thread;
                threads.push(doc.thread(t).cloned().unwrap_or_else(|| fallback_thread(0)));
                cur_thread = Some(t.as_str());
            }
        }
        let prefix: Vec<&Run> = prefix.iter().filter(|r| !r.is_empty()).collect();
        for (k, run) in prefix.iter().enumerate() {
            b.run(run, u32::MAX);
            if k + 1 == basting {
                // the basting is pulled out after sewing: tied off and cut
                // on its own, whatever comes next (the knockdown)
                if k + 1 < prefix.len() {
                    b.cut(u32::MAX, false, false);
                }
                basting_end = Some(b.out.len());
            }
        }
        // in its own colour the colour change before the design trims
        if prefix_thread.is_none() {
            b.cut(u32::MAX, false, false);
        }
    }
    let own_prefix = prefix_thread.is_some() && !prefix.is_empty();
    let mut first_object = true;

    // NOVAstitch (module 0, contract rev 1908–1911): a column sewn in visits ends where its last
    // visit ends: its trim, stop or force lock there only (each visit is a copy of the column)
    let last_visit: std::collections::HashMap<&str, usize> = items.iter().enumerate().filter_map(|(n, (oi, _))| doc.objects[*oi].visit_of.as_deref().map(|v| (v, n))).collect();
    for (n, (oi, runs)) in items.iter().enumerate() {
        let obj = &doc.objects[*oi];
        let column_ends_here = obj.visit_of.as_deref().is_none_or(|v| last_visit.get(v) == Some(&n));
        let o = *oi as u32;
        // a colour change only when the spool changes (threads fitted or
        // merged onto the same spool are sewn as one colour)
        let after_prefix = std::mem::replace(&mut first_object, false) && own_prefix;
        // NOVAstitch (module j): an appliqué starts in «Appliqué» (a layered 3D in its own thread: rev 2166–2167)
        let first_thread = crate::stitches::layered3d::start_thread(obj, doc, runs);
        if after_prefix || cur_thread.map_or(true, |c| !doc.same_spool(c, first_thread)) {
            if cur_thread.is_some() || after_prefix {
                // the tie-off and colour change end the prefix when it has its own colour
                b.cut(if after_prefix { u32::MAX } else { o }, false, true);
                b.pending = Some((ConnectionKind::ColorChange, false));
                let applique = |k: usize| matches!(doc.objects[items[k].0].stitch, StitchParams::Applique(_));
                b.applique_change = !after_prefix && (applique(n) || (n > 0 && applique(n - 1)));
            }
            threads.push(thread_of(first_thread, threads.len()));
            cur_thread = Some(first_thread);
        }
        b.ties = object_ties(obj);
        b.lock = obj.lock.unwrap_or_default();
        b.satin = matches!(obj.stitch, StitchParams::Satin(_));
        b.min_stitch = obj.min_stitch.unwrap_or(doc.machine.min_stitch).max(0.0);
        b.min_jump = obj.min_jump.unwrap_or(doc.machine.trim_distance).max(0.0);
        b.min_jump_set = obj.min_jump.is_some();
        b.lettering = obj.lettering.as_ref();
        // NOVAstitch (module 0, contract rev 2117): out of a sparse copy (`span.sparse`) a join is
        // no join: the connection follows the rules nobody chose (sewn up to «Sew through up to»,
        // then sewn if covered, else a trim or a jump); a jump chosen by hand stays
        b.link = match obj.link {
            Some(ObjectLink::Join) if obj.span.as_ref().is_some_and(|s| s.sparse) => None,
            l => l,
        };
        for run in runs {
            b.at = at;
            at += 1;
            if crate::stitches::layered3d::is_thread_switch(run) {
                // NOVAstitch (module j): the appliqué's steps in their threads (the layered 3D has no
                // thread change since contract rev 2166–2167: the whole piece in the object's thread)
                if cur_thread.map_or(true, |c| !doc.same_spool(c, &obj.thread)) {
                    if matches!(obj.stitch, StitchParams::Applique(_)) {
                        // the appliqué (25/11): trim, then the colour change (every machine stops)
                        b.cut(o, false, false);
                        if let Some(p) = b.pos {
                            b.out.push(Stitch::new(p, flags::COLOR_CHANGE, o));
                        }
                    } else {
                        b.cut(o, false, true);
                    }
                    b.pending = Some((ConnectionKind::ColorChange, false));
                    threads.push(doc.thread(&obj.thread).cloned().unwrap_or_else(|| fallback_thread(threads.len())));
                    cur_thread = Some(obj.thread.as_str());
                }
                continue;
            }
            if is_stop(run) {
                // stop inside the object (appliqué steps)
                if b.pos.is_some() {
                    b.cut(o, true, false);
                }
                continue;
            }
            b.run(run, o);
        }
        let is_last = n + 1 == items.len();
        // NOVAstitch (module 0, rev 2045): a trim of r's route after a visit that is not the column's last (a «trim»
        // passage, postman.ts objectsOf: trimAfter with no link) is made there; the user's trim or stop copied into
        // the visit from the column (still joined to what follows) waits for the last visit (rev 1908)
        let route_trim = !column_ends_here && obj.trim_after && obj.link.is_none();
        if (obj.trim_after || obj.stop_after) && !is_last && column_ends_here {
            b.cut(o, obj.stop_after, false);
            b.pending = Some((ConnectionKind::Trim, true));
        } else if route_trim && !is_last {
            b.cut(o, false, false);
            b.pending = Some((ConnectionKind::Trim, true));
        } else if obj.force_lock && !is_last && column_ends_here {
            b.force_lock(o);
            b.pending = Some((ConnectionKind::Jump, false));
        }
    }
    if let Some(p) = b.pos {
        if b.m.ties && !b.needs_tie_in {
            let owner = b.last_obj;
            b.tie_off(p, owner);
        }
        let p = b.pos.unwrap_or(p);
        b.out.push(Stitch::new(p, flags::TRIM, u32::MAX));
        b.out.push(Stitch::new(p, flags::END, u32::MAX));
    }
    StitchPlan { stitches: b.out, threads, basting: basting_end.map(|e| (0, e)), links: b.links }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::*;

    fn obj(id: &str, paths: Vec<SubPath>, stitch: StitchParams) -> Object {
        Object {
            id: id.into(),
            name: id.into(),
            thread: "t".into(),
            visible: true,
            locked: false,
            paths,
            stitch,
            trim_after: false,
            stop_after: false,
            ties: Default::default(),
            force_lock: false,
            min_stitch: None,
            min_jump: None,
            clone: None,
            patterns: vec![],
            start: None,
            end: None,
            lock: None,
            color_sort_index: None, lettering: None, sewn_for: None,
            link: None,
            span: None, along: None,
            visit_of: None,
        }
    }
    fn square(x: f64, y: f64, s: f64) -> Vec<SubPath> {
        vec![SubPath::polyline(&[pt(x, y), pt(x + s, y), pt(x + s, y + s), pt(x, y + s)], true)]
    }
    fn doc(objects: Vec<Object>) -> Document {
        Document {
            threads: vec![Thread { id: "t".into(), name: "x".into(), color: "#000000".into(), brand: "".into(), code: "".into(), weight: None, yarn: None }],
            objects,
            ..Default::default()
        }
    }
    fn count(plan: &StitchPlan, f: u8) -> usize {
        plan.stitches.iter().filter(|s| s.is(f)).count()
    }

    #[test]
    fn threads_on_the_same_spool_need_no_colour_change() {
        let th = |id: &str, color: &str, code: &str| Thread { id: id.into(), name: id.into(), color: color.into(), brand: "Madeira".into(), code: code.into(), weight: None, yarn: None };
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let mk = |a: &str, b: &str| {
            let mut d = doc(vec![Object { thread: "a".into(), ..obj("1", square(0.0, 0.0, 10.0), fill.clone()) }, Object { thread: "b".into(), ..obj("2", square(20.0, 0.0, 10.0), fill.clone()) }]);
            d.threads = vec![th("a", a, "1621"), th("b", b, if a.eq_ignore_ascii_case(b) { "1621" } else { "1800" })];
            d
        };
        let same = Engine::new().plan(&mk("#b8521c", "#B8521C"));
        assert_eq!(count(&same, flags::COLOR_CHANGE), 0, "one spool, one colour");
        assert_eq!(same.threads.len(), 1);
        let other = Engine::new().plan(&mk("#b8521c", "#1c1c1c"));
        assert_eq!(count(&other, flags::COLOR_CHANGE), 1);
        assert_eq!(other.threads.len(), 2);
    }

    #[test]
    fn thread_weight_scales_density() {
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let mut d = doc(vec![obj("a", square(0.0, 0.0, 30.0), fill)]);
        let n = |d: &Document| Engine::new().plan(d).stitches.iter().filter(|s| s.is_stitch()).count() as f64;
        let std = n(&d);
        d.options.thread_weight = 60; // 0.35 / 0.40 spacing: more rows
        let fine = n(&d);
        d.options.thread_weight = 12; // 0.80 / 0.40: half the rows
        let heavy = n(&d);
        assert!(fine > std * 1.08 && heavy < std * 0.65, "{fine} / {std} / {heavy}");
    }

    // NOVAstitch (module m, board B154–B156, B174): a thread's list entry (`nova.yarn`) carries its own density
    // factor, the human decision-maker's Serafil 200/2: 0.467 (7 % denser than No. 75's 0.5). The satin rows of a
    // 4 mm column move from 0.30 mm (No. 75) to 0.28 mm; without an entry, or with one the standard does not
    // allow, every stitch is as before.
    fn yarn_doc(nova: Option<&str>) -> Document {
        let satin = StitchParams::Satin(SatinParams { spacing: 0.6, contour_underlay: false, zigzag_underlay: false, center_walk: false, underlay_auto: false, ..Default::default() });
        let rect = vec![SubPath::polyline(&[pt(0.0, 0.0), pt(4.0, 0.0), pt(4.0, 30.0), pt(0.0, 30.0)], true)];
        let nova = nova.map_or(String::new(), |n| format!(r#","nova":{n}"#));
        let thread = format!(r##"{{"id":"t","name":"x","color":"#000000","brand":"","code":"","weight":75{nova}}}"##);
        Document { threads: vec![serde_json::from_str(&thread).unwrap()], ..doc(vec![obj("a", rect, satin)]) }
    }
    /// The satin's row spacing along the column (mm): the mean step along it between two stitches on the same side.
    fn row_spacing(plan: &StitchPlan) -> f64 {
        let p: Vec<Point> = plan.stitches.iter().filter(|s| s.is_stitch()).map(|s| s.pos()).collect();
        let mut d: Vec<f64> = p.windows(3).filter(|w| (w[0].x - w[2].x).abs() < 0.5 && (w[0].x - w[1].x).abs() > 2.0).map(|w| (w[2].y - w[0].y).abs()).collect();
        d.iter().sum::<f64>() / d.len() as f64
    }

    #[test]
    fn a_yarn_sews_with_its_own_factor() {
        let serafil = r#"{"kind":"standard","yarn":{"id":"serafil-200-2","densityScale":0.467}}"#;
        let (n75, ns) = (Engine::new().plan(&yarn_doc(None)), Engine::new().plan(&yarn_doc(Some(serafil))));
        let (s75, ss) = (row_spacing(&n75), row_spacing(&ns));
        assert!((s75 - 0.30).abs() < 0.006 && (ss - 0.28).abs() < 0.006, "No. 75 {s75:.4} mm, Serafil {ss:.4} mm");
        // the engine's memory: the same engine sews again when the thread changes (the key has the factor)
        let mut e = Engine::new();
        let first = e.plan(&yarn_doc(None)).stitches.len();
        assert_eq!(e.plan(&yarn_doc(Some(serafil))).stitches.len(), ns.stitches.len());
        assert_eq!(e.plan(&yarn_doc(None)).stitches.len(), first);
    }

    #[test]
    fn without_a_yarn_every_stitch_is_as_before() {
        let before = Engine::new().plan(&yarn_doc(None)).stitches;
        for nova in [r#"{"kind":"metallic"}"#, r#"{"yarn":{"id":"x","densityScale":0}}"#, r#"{"yarn":{"id":"x","densityScale":5}}"#, r#"{"yarn":{"densityScale":0.467}}"#, r#"{"yarn":"serafil"}"#] {
            assert_eq!(Engine::new().plan(&yarn_doc(Some(nova))).stitches, before, "{nova}");
        }
    }

    /// NOVAstitch (module m, B176–B178): the satin of `yarn_doc` written for a thread (`nova.sewnFor`), sewn with
    /// the thread of weight `w` (and list entry `nova`).
    fn sewn_for_doc(sewn_for: Option<&str>, w: u32, nova: Option<&str>) -> Document {
        let mut d = yarn_doc(nova);
        d.threads[0].weight = Some(w);
        if let Some(sf) = sewn_for {
            let mut o: serde_json::Value = serde_json::to_value(&d.objects[0]).unwrap();
            o["nova"] = serde_json::from_str(&format!(r#"{{"sewnFor":{sf}}}"#)).unwrap();
            d.objects[0] = serde_json::from_value(o).unwrap();
        }
        d
    }

    #[test]
    fn values_written_for_a_thread_are_sewn_for_it() {
        // a font drawn for No. 75 at 0.6: with No. 75 0.6, with Serafil 0.6 × 0.467 / 0.5, with 60 and 40 0.6 (never above 1)
        let serafil = r#"{"yarn":{"id":"serafil-200-2","densityScale":0.467}}"#;
        let for75 = Some(r#"{"weight":75}"#);
        let at = |d: Document| row_spacing(&Engine::new().plan(&d));
        let (s75, ss, s60, s40) = (at(sewn_for_doc(for75, 75, None)), at(sewn_for_doc(for75, 75, Some(serafil))), at(sewn_for_doc(for75, 60, None)), at(sewn_for_doc(for75, 40, None)));
        assert!((s75 - 0.60).abs() < 0.012, "No. 75 {s75:.4}");
        assert!((ss - 0.60 * 0.934).abs() < 0.012, "Serafil {ss:.4}");
        assert!((s60 - 0.60).abs() < 0.012 && (s40 - 0.60).abs() < 0.012, "No. 60 {s60:.4}, No. 40 {s40:.4}");
        // B183: a thread heavier than No. 40 widens as today (No. 30 × 1.25, No. 12 × 2), for a font of No. 75 or No. 60
        let (s30, s12) = (at(sewn_for_doc(for75, 30, None)), at(sewn_for_doc(for75, 12, None)));
        assert!((s30 - 0.75).abs() < 0.015 && (s12 - 1.2).abs() < 0.024, "No. 30 {s30:.4}, No. 12 {s12:.4}");
        let for60 = Some(r#"{"weight":60}"#);
        assert_eq!(Engine::new().plan(&sewn_for_doc(for60, 30, None)).stitches, Engine::new().plan(&sewn_for_doc(None, 30, None)).stitches);
        assert_eq!(Engine::new().plan(&sewn_for_doc(for60, 12, None)).stitches, Engine::new().plan(&sewn_for_doc(None, 12, None)).stitches);
        // a font drawn for the Serafil, sewn with the Serafil: as drawn
        let fors = format!(r#"{{"weight":75,"yarn":{{"id":"serafil-200-2","densityScale":0.467}}}}"#);
        let sss = at(sewn_for_doc(Some(&fors), 75, Some(serafil)));
        assert!((sss - 0.60).abs() < 0.012, "Serafil font with Serafil {sss:.4}");
        // the engine's memory: the same object with and without the field is sewn again
        let mut e = Engine::new();
        let a = e.plan(&sewn_for_doc(None, 75, None)).stitches.len();
        assert_ne!(e.plan(&sewn_for_doc(for75, 75, None)).stitches.len(), a);
    }

    #[test]
    fn without_a_valid_sewn_for_every_stitch_is_as_before() {
        for w in [75, 60, 40] {
            let before = Engine::new().plan(&sewn_for_doc(None, w, None)).stitches;
            for sf in [r#"{}"#, r#"{"weight":0}"#, r#"{"weight":"75"}"#, r#"{"yarn":{"id":"x","densityScale":0}}"#, r#""75""#] {
                assert_eq!(Engine::new().plan(&sewn_for_doc(Some(sf), w, None)).stitches, before, "No. {w} {sf}");
            }
        }
    }

    #[test]
    fn the_spacing_sewn_is_the_engines() {
        // the panel's «si cuce a»: the font's 0.6 for No. 75, with No. 75 0.6, with Serafil 0.6 × 0.934; on denim × 1.05
        let serafil = r#"{"yarn":{"id":"serafil-200-2","densityScale":0.467}}"#;
        let for75 = Some(r#"{"weight":75}"#);
        let near = |a: Option<f64>, b: f64| a.is_some_and(|a| (a - b).abs() < 1e-9);
        assert!(near(sewn_spacing_of(&sewn_for_doc(for75, 75, None), "a"), 0.6));
        assert!(near(sewn_spacing_of(&sewn_for_doc(for75, 75, Some(serafil)), "a"), 0.6 * 0.467 / 0.5));
        let mut denim = sewn_for_doc(for75, 75, None);
        denim.fabric = Fabric::Denim;
        assert!(near(sewn_spacing_of(&denim, "a"), 0.6 * 1.05));
        assert!(near(sewn_spacing_of(&sewn_for_doc(None, 75, None), "a"), 0.3) && sewn_spacing_of(&denim, "nessuno").is_none());
        assert!(near(sewn_spacing_of(&sewn_for_doc(for75, 30, None), "a"), 0.75) && near(sewn_spacing_of(&sewn_for_doc(for75, 12, None), "a"), 1.2));
    }

    #[test]
    fn a_yarn_is_its_own_cone() {
        let mut d = yarn_doc(None);
        let mut serafil = d.threads[0].clone();
        serafil.id = "s".into();
        serafil.yarn = Some(Yarn { id: "serafil-200-2".into(), density_scale: 0.467 });
        let mut same = d.threads[0].clone();
        same.id = "u".into();
        d.threads.extend([serafil, same]);
        assert!(!d.same_spool("t", "s") && d.same_spool("t", "u"));
    }

    #[test]
    fn thread_use_follows_the_novastitch_formula() {
        // NOVAstitch, module l (formula of the human decision-maker, replaces Madeira's):
        // top = 5/3 · L + 15 mm · T, bobbin = 1/2 · L + 15 mm · T
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let d = doc(vec![obj("a", square(0.0, 0.0, 30.0), fill)]);
        let plan = Engine::new().plan(&d);
        let st = plan.stats(800.0, 6.0, 12.0);
        let mut len = 0.0;
        let mut last: Option<Point> = None;
        for s in &plan.stitches {
            if s.is(flags::TRIM) || s.is(flags::COLOR_CHANGE) {
                last = None;
            } else if s.is_stitch() {
                len += last.map_or(0.0, |c: Point| c.dist(s.pos()));
                last = Some(s.pos());
            }
        }
        let cut = 15.0 * st.trims as f64;
        assert!(len > 1000.0, "{len}");
        assert!((st.thread_m * 1000.0 - (len * 5.0 / 3.0 + cut)).abs() < 1e-6);
        assert!((st.bobbin_m * 1000.0 - (len / 2.0 + cut)).abs() < 1e-6);
    }

    // NOVAstitch (module 0, contract rev 2050–2051): «Remove hidden stitching» is gone from the
    // program and from the standard: a file of others that still carries its settings is read
    // (unknown fields) and sewn whole, the same as without them
    #[test]
    fn hidden_stitching_settings_are_ignored() {
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let line = StitchParams::Running(Default::default());
        let off = doc(vec![
            obj("a", square(0.0, 0.0, 30.0), fill.clone()),
            obj("l", vec![SubPath::polyline(&[pt(2.0, 15.0), pt(28.0, 15.0)], false)], line),
            obj("b", square(5.0, 5.0, 20.0), fill.clone()),
            obj("c", square(40.0, 0.0, 10.0), fill.clone()),
            obj("d", square(38.0, -2.0, 14.0), fill),
        ]);
        // the old settings, as a file of others still has them: unknown fields now
        let mut json = serde_json::to_value(&off).unwrap();
        for (k, v) in [("removeOverlaps", serde_json::json!(true)), ("trimRunning", serde_json::json!(true)), ("keepUnderlay", serde_json::json!(true)), ("overlapMargin", serde_json::json!(0.0)), ("coverMinWidth", serde_json::json!(1.5)), ("minFragment", serde_json::json!(2.0))] {
            json["options"][k] = v;
        }
        json["objects"][0]["hidden"] = serde_json::json!({"covers": "never", "keep": true});
        let on: Document = serde_json::from_value(json).unwrap();
        let (a, b) = (Engine::new().plan(&off), Engine::new().plan(&on));
        assert!(a.stitches.iter().any(|s| s.object == 2), "the design has stitches");
        assert_eq!(a.stitches.len(), b.stitches.len());
        assert!(a.stitches.iter().zip(&b.stitches).all(|(x, y)| x.x == y.x && x.y == y.y && x.flags == y.flags && x.object == y.object), "the same stitches");
        // and the fill under the other, all of it
        assert!(b.stitches.iter().any(|s| s.object == 3));
    }

    #[test]
    fn applique_emits_stops() {
        // NOVAstitch (25/11): a stop after the placement, a colour change after the tack-down
        let d = doc(vec![obj("a", square(0.0, 0.0, 30.0), StitchParams::Applique(AppliqueParams::default()))]);
        let plan = Engine::new().plan(&d);
        assert_eq!((count(&plan, flags::STOP), count(&plan, flags::COLOR_CHANGE)), (1, 1));
    }

    /// NOVAstitch (module 0, contract rev 2460): the colour change from one appliqué to the next, far: trimmed first;
    /// near (3 mm at most to sew): as before; between two objects that are no appliqués: never a trim of our own.
    #[test]
    fn a_far_colour_change_at_an_applique_is_trimmed() {
        let ap = || StitchParams::Applique(AppliqueParams::default());
        // (way, trim just before the change) of the change between the two objects
        let change = |a: Object, b: Object| {
            let p = Engine::new().plan(&Document { objects: vec![a, b], ..two_threads() });
            let first = p.stitches.iter().position(|s| s.object == 1 && s.is_stitch()).unwrap();
            let k = p.stitches[..first].iter().rposition(|s| s.is(flags::COLOR_CHANGE)).unwrap();
            let last = p.stitches[..k].iter().rposition(|s| s.is_stitch()).unwrap();
            (p.stitches[last].pos().dist(p.stitches[first].pos()), p.stitches[k - 1].is(flags::TRIM))
        };
        let (way, cut) = change(obj("a", square(0.0, 0.0, 15.0), ap()), obj("b", square(40.0, 0.0, 15.0), ap()));
        assert!(way > 10.0 && cut, "two far appliqués: {way:.2} mm, trimmed {cut}");
        let line = |id: &str, a: Point, b: Point, t: &str| Object { thread: t.into(), ..obj(id, vec![SubPath::polyline(&[a, b], false)], StitchParams::Running(RunningParams::default())) };
        let (way, cut) = change(line("a", pt(35.0, 1.25), pt(15.0, 1.25), "t"), obj("b", square(0.0, 0.0, 15.0), ap()));
        assert!(way < 3.0 && !cut, "a near appliqué: {way:.2} mm, trimmed {cut}");
        let (way, cut) = change(line("a", pt(0.0, 0.0), pt(20.0, 0.0), "t"), line("b", pt(60.0, 0.0), pt(80.0, 0.0), "u"));
        assert!(way > 10.0 && !cut, "no appliqué: {way:.2} mm, trimmed {cut}");
    }
    fn two_threads() -> Document {
        let th = |id: &str, color: &str| Thread { id: id.into(), name: id.into(), color: color.into(), brand: "".into(), code: "".into(), weight: None, yarn: None };
        Document { threads: vec![th("t", "#000000"), th("u", "#ff0000")], ..Default::default() }
    }

    #[test]
    fn objects_start_near_where_the_last_one_ended() {
        let line = |a: [f64; 2], b: [f64; 2]| vec![SubPath::polyline(&[pt(a[0], a[1]), pt(b[0], b[1])], false)];
        let run = StitchParams::Running(RunningParams::default());
        // the second line is drawn from its far end
        let d = doc(vec![obj("a", line([0.0, 0.0], [30.0, 0.0]), run.clone()), obj("b", line([60.0, 10.0], [32.0, 10.0]), run)]);
        let plan = Engine::new().plan(&d);
        let first_b = plan.stitches.iter().find(|s| s.object == 1 && s.is_stitch()).unwrap();
        assert!(first_b.x < 35.0, "starts at the near end: {first_b:?}");
        // a fill starts on the side facing the previous object
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let d = doc(vec![obj("a", line([0.0, 0.0], [10.0, 0.0]), StitchParams::Running(RunningParams::default())), obj("b", square(12.0, -5.0, 20.0), fill)]);
        let plan = Engine::new().plan(&d);
        let first_b = plan.stitches.iter().find(|s| s.object == 1 && s.is_stitch()).unwrap();
        assert!(first_b.x < 17.0, "fill starts near: {first_b:?}");
    }

    #[test]
    fn knockdown_comes_first_in_its_own_colour() {
        let fill = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        let mut d = doc(vec![obj("a", square(10.0, 10.0, 20.0), fill.clone()), obj("b", square(40.0, 10.0, 10.0), fill)]);
        d.options.knockdown = true;
        d.options.knockdown_offset = 2.0;
        d.options.knockdown_color = "#ffffff".into();
        let plan = Engine::new().plan(&d);
        // the net first, in its own thread, then a colour change to the design
        assert_eq!(plan.threads[0].color, "#ffffff");
        assert_eq!(plan.threads.len(), 2);
        assert_eq!(count(&plan, flags::COLOR_CHANGE), 1);
        let net: Vec<_> = plan.stitches.iter().take_while(|s| !s.is(flags::COLOR_CHANGE)).filter(|s| s.is_stitch()).collect();
        assert!(net.iter().all(|s| s.object == u32::MAX));
        assert!(net.len() > 50, "{} stitches", net.len());
        // it reaches beyond the design (2 mm) and covers both objects
        let (minx, maxx) = net.iter().fold((f64::MAX, f64::MIN), |(a, b), s| (a.min(s.x), b.max(s.x)));
        assert!(minx < 9.0 && minx > 7.0 && maxx > 50.5, "{minx} {maxx}");
        // the trim before the colour change is not doubled
        let i = plan.stitches.iter().position(|s| s.is(flags::COLOR_CHANGE)).unwrap();
        assert!(!(plan.stitches[i - 1].is(flags::TRIM) && plan.stitches[i - 2].is(flags::TRIM)));
        // auto underlay is lighter on top of it: edge runs only
        let auto = StitchParams::Fill(FillParams { underlay_auto: true, ..Default::default() });
        let mut d2 = doc(vec![obj("a", square(10.0, 10.0, 30.0), auto)]);
        let ul = |d: &Document| Engine::new().plan(d).stitches.iter().filter(|s| s.is(flags::UNDERLAY)).count();
        let without = ul(&d2);
        d2.options.knockdown = true;
        assert!(ul(&d2) * 2 < without, "{} vs {}", ul(&d2), without);
    }

    #[test]
    fn basting_box_comes_first() {
        let mut d = doc(vec![obj("a", square(10.0, 10.0, 20.0), StitchParams::Running(RunningParams::default()))]);
        d.options.basting = Basting::Box;
        d.options.basting_margin = 5.0;
        let plan = Engine::new().plan(&d);
        let first = plan.stitches.iter().find(|s| s.is_stitch()).unwrap();
        assert_eq!(first.object, u32::MAX);
        assert!((first.x - 5.0).abs() < 0.01 && (first.y - 5.0).abs() < 0.01, "{first:?}");
        assert!(count(&plan, flags::TRIM) >= 2);
    }

    #[test]
    fn basting_contour_hugs_the_design() {
        let mut d = doc(vec![obj("a", square(0.0, 0.0, 20.0), StitchParams::Fill(FillParams::default()))]);
        d.options.basting = Basting::Contour;
        d.options.basting_margin = 3.0;
        let plan = Engine::new().plan(&d);
        let bast: Vec<_> = plan.stitches.iter().filter(|s| s.object == u32::MAX && s.is_stitch()).collect();
        assert!(bast.len() > 10);
        for s in bast.iter().filter(|s| !s.is(flags::TIE)) {
            let dx = (s.x - 10.0).abs() - 10.0;
            let dy = (s.y - 10.0).abs() - 10.0;
            let d = dx.max(dy);
            assert!(d > 2.0 && d < 4.0, "basting {} mm from the edge", d);
        }
    }

    #[test]
    fn an_objects_min_jump_sews_through_short_gaps() {
        let run = StitchParams::Running(RunningParams::default());
        let line = |x: f64| vec![SubPath::polyline(&[pt(x, 0.0), pt(x + 10.0, 0.0)], false)];
        let mut d = doc(vec![obj("a", line(0.0), run.clone()), obj("b", line(15.0), run)]);
        d.machine.trim_distance = 3.0;
        let base = count(&Engine::new().plan(&d), flags::TRIM);
        d.objects[0].min_jump = Some(8.0);
        assert_eq!(count(&Engine::new().plan(&d), flags::TRIM), base - 1, "the first object's 8 mm minimum jump sews through the 5 mm gap");
        d.objects[0].min_jump = None;
        d.objects[1].min_jump = Some(8.0);
        assert_eq!(count(&Engine::new().plan(&d), flags::TRIM), base, "the limit of the object before the gap counts");
    }

    #[test]
    fn an_objects_min_stitch_drops_short_stitches() {
        let run = StitchParams::Running(RunningParams { length: 1.0, ..Default::default() });
        let mut d = doc(vec![obj("a", vec![SubPath::polyline(&[pt(0.0, 0.0), pt(20.0, 0.0)], false)], run)]);
        let n = |d: &Document| Engine::new().plan(d).stitches.iter().filter(|s| s.is_stitch() && !s.is(flags::TIE)).count();
        let all = n(&d);
        d.objects[0].min_stitch = Some(1.5);
        assert!(n(&d) < all * 2 / 3, "1 mm stitches dropped below a 1.5 mm minimum: {} of {all}", n(&d));
    }
}

#[cfg(test)]
mod trim_tests {
    use super::*;
    use crate::model::*;

    fn line(id: &str, thread: &str, pts: &[(f64, f64)]) -> Object {
        let p: Vec<Point> = pts.iter().map(|&(x, y)| pt(x, y)).collect();
        Object {
            id: id.into(),
            name: id.into(),
            thread: thread.into(),
            visible: true,
            locked: false,
            paths: vec![SubPath::polyline(&p, false)],
            stitch: StitchParams::Running(RunningParams::default()),
            trim_after: false,
            stop_after: false,
            ties: Default::default(),
            force_lock: false,
            min_stitch: None,
            min_jump: None,
            clone: None,
            patterns: vec![],
            start: None,
            end: None,
            lock: None,
            color_sort_index: None, lettering: None, sewn_for: None,
            link: None,
            span: None, along: None,
            visit_of: None,
        }
    }
    fn thread(id: &str, color: &str) -> Thread {
        Thread { id: id.into(), name: id.into(), color: color.into(), brand: "".into(), code: "".into(), weight: None, yarn: None }
    }
    fn plan(objects: Vec<Object>) -> StitchPlan {
        let d = Document { threads: vec![thread("a", "#000000"), thread("b", "#ff0000")], objects, ..Default::default() };
        crate::Engine::new().plan(&d)
    }
    fn trims(p: &StitchPlan) -> usize {
        p.stitches.iter().filter(|s| s.is(flags::TRIM)).count()
    }

    #[test]
    fn a_colour_change_cuts_without_a_trim_of_its_own() {
        // the machine trims at a colour change (Ink/Stitch writes no trim there)
        let p = plan(vec![line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), line("2", "b", &[(0.0, 10.0), (20.0, 10.0)])]);
        let cc = p.stitches.iter().position(|s| s.is(flags::COLOR_CHANGE)).unwrap();
        assert!(!p.stitches[cc - 1].is(flags::TRIM), "no trim right before the colour change");
        // tied off before it, tied in after it
        assert!(p.stitches[cc - 1].is(flags::TIE) && p.stitches[cc - 2].is(flags::TIE));
        let next = cc + p.stitches[cc..].iter().position(|s| s.is_stitch()).unwrap();
        assert!(p.stitches[next + 1].is(flags::TIE), "tie-in after the colour change");
        // only the end trims
        assert_eq!(trims(&p), 1);
    }

    #[test]
    fn a_shape_lock_of_a_satin_stays_in_its_column() {
        // NOVAstitch (module 0, B60, contract rev 2446, 2450): a column 2 mm wide along x, from 0 to 20, with underlay
        // and without, and one with no room for a shape, where the lock goes back and forth
        let satin = |wide: f64, long: f64, underlay: bool, style: &str| {
            let mut o = line("s", "t", &[(0.0, 0.0), (long, 0.0)]);
            o.stitch = serde_json::from_value(serde_json::json!({ "type": "satin", "width": wide, "spacing": 0.4, "centerWalk": underlay, "contourUnderlay": underlay })).unwrap();
            o.lock = serde_json::from_value(serde_json::json!({ "start": style, "end": style })).unwrap();
            plan(vec![o])
        };
        let ties = |p: &StitchPlan| -> Vec<(f64, f64)> { p.stitches.iter().filter(|s| s.is(flags::TIE)).map(|s| (s.x, s.y)).collect() };
        for style in ["arrow", "bowtie", "cross", "star", "simple", "triangle", "zigzag"] {
            for underlay in [false, true] {
                let t = ties(&satin(2.0, 20.0, underlay, style));
                assert!(t.len() >= 6, "{style}: {t:?}");
                for (x, y) in &t {
                    assert!(y.abs() <= 1.06 && (-0.06..=20.06).contains(x), "{style}, underlay {underlay}: {x}, {y} out of the column");
                }
            }
            // (the bowtie's stitches are long for its size: it still fits there)
            if style != "bowtie" {
                assert_eq!(ties(&satin(0.3, 0.4, false, style)), ties(&satin(0.3, 0.4, false, "backForth")), "{style}: too small there");
            }
        }
    }

    #[test]
    fn a_passage_over_bare_fabric_is_one_stitch_up_to_5_mm() {
        // NOVAstitch (module 0, contract rev 2469, with r): a passage of the optimizer, 2 mm stitches: one stitch on each
        // straight stretch up to 5 mm over bare fabric; its nodes stay; as before over a line, over 5 mm, on another object
        let points = |id: &str, nodes: &[(f64, f64)], under: bool, bean: u32| -> usize {
            let mut w = line(id, "t", nodes);
            w.stitch = serde_json::from_value(serde_json::json!({ "type": "running", "length": 2.0, "beanRepeats": bean })).unwrap();
            let mut d = Document::default();
            d.threads = vec![thread("t", "#000000")];
            d.objects = if under { vec![line("u", "t", &[(-9.0, 0.0), (20.0, 0.0)]), w] } else { vec![w] };
            let last = d.objects.len() as u32 - 1;
            let p = Engine::new().plan(&d);
            let at: Vec<Point> = p.stitches.iter().filter(|s| s.is_stitch() && s.object == last && s.flags & flags::TIE == 0).map(|s| s.pos()).collect();
            for n in nodes {
                assert!(at.iter().any(|q| q.dist(pt(n.0, n.1)) < 1e-3), "the node {n:?} stays: {at:?}");
            }
            // the judge is told the same
            if bean == 0 && id == "a-rp1" && nodes.len() == 2 {
                let q = Engine::new().join_points(&d, &[(pt(nodes[0].0, nodes[0].1), pt(nodes[1].0, nodes[1].1))], Some(2.0));
                assert_eq!(q[0].len() + 2, at.len(), "{nodes:?} {at:?}");
            }
            at.len()
        };
        let way = |l: f64| [(0.0, 0.0), (l, 0.0)];
        assert_eq!([1.5, 3.0, 4.9].map(|l| points("a-rp1", &way(l), false, 0)), [2, 2, 2]);
        assert_eq!(points("a-rp1", &[(0.0, 0.0), (4.0, 0.0), (4.0, 4.0)], false, 0), 3);
        assert_eq!([3.0, 4.9].map(|l| points("a-rp1", &way(l), true, 0)), [3, 4]);
        assert_eq!(points("a-rp1", &way(5.5), false, 0), 4);
        assert_eq!(points("a", &way(4.9), false, 0), 4);
        assert!(points("a-rp1", &way(4.9), false, 2) > 4);
    }

    #[test]
    fn a_join_over_bare_fabric_is_one_stitch_up_to_5_mm() {
        // NOVAstitch (module 0, contract rev 2469): two fills with a gap between them, joined: no needle point in the
        // gap up to 5 mm; over it as before, and as before too where a third object lies under the point
        let square = |id: &str, x: f64| {
            let mut o = line(id, "t", &[(x, 0.0), (x + 6.0, 0.0), (x + 6.0, 6.0), (x, 6.0)]);
            o.paths[0].closed = true;
            o.stitch = serde_json::from_value(serde_json::json!({ "type": "fill" })).unwrap();
            o
        };
        let points = |gap: f64, under: bool| -> usize {
            let mut a = square("a", 0.0);
            (a.end, a.link) = (Some([6.0, 3.0]), Some(ObjectLink::Join));
            let mut b = square("b", 6.0 + gap);
            b.start = Some([6.0 + gap, 3.0]);
            let mut d = Document::default();
            d.threads = vec![thread("t", "#000000")];
            d.objects = if under { vec![line("u", "t", &[(6.0 + gap / 2.0, -9.0), (6.0 + gap / 2.0, 9.0)]), a, b] } else { vec![a, b] };
            let p = Engine::new().plan(&d);
            let l = p.links.last().unwrap();
            let (from, to) = (pt(l.start[0], l.start[1]), pt(l.end[0], l.end[1]));
            assert!((from.dist(to) - gap).abs() < 0.9, "the way is the gap: {from:?} {to:?}");
            let mid = |s: &&Stitch| s.is_stitch() && seg_dist(s.pos(), from, to) < 1e-6 && s.pos().dist(from) > 0.1 && s.pos().dist(to) > 0.1;
            let n = p.stitches.iter().filter(mid).filter(|s| s.x > 6.3 && s.x < 5.7 + gap).count();
            // the judge is told the same
            let q = Engine::new().join_points(&d, &[(from, to)], None);
            assert_eq!(q[0].iter().filter(|s| s.x > 6.3 && s.x < 5.7 + gap).count(), n, "gap {gap}, under {under}");
            n
        };
        assert_eq!([2.0, 3.0, 4.0].map(|g| points(g, false)), [0, 0, 0]);
        assert_eq!([3.0, 4.0].map(|g| points(g, true)), [1, 1]);
        assert!(points(7.0, false) >= 2);
    }

    #[test]
    fn object_trims_are_the_plan_s_for_where_the_thread_arrives() {
        // NOVAstitch (module 0, B61 cause 7, contract rev 2445): a line in two paths, sewn from the end the thread
        // arrives at: the first path begins at its end nearest the thread: 2 mm between the paths from the left (sewn), 12 mm back over the first path otherwise (cut)
        let two = |gap: f64| {
            let mut x = line("x", "t", &[(0.0, 0.0), (10.0, 0.0)]);
            x.paths.extend(line("y", "t", &[(10.0 + gap, 0.0), (20.0 + gap, 0.0)]).paths);
            x
        };
        for gap in [2.0, 4.0, 6.0, 9.0, 12.0] {
            for (from, at) in [((-6.0, 0.0), (-1.0, 0.0)), ((9.5, -4.0), (9.5, -1.0)), ((40.0, 0.0), (21.0 + gap, 0.0))] {
                let before = line("a", "t", &[from, at]);
                let mut d = Document::default();
                d.threads = vec![thread("t", "#000000")];
                d.objects = vec![before, two(gap)];
                let p = Engine::new().plan(&d);
                // the plan's own cuts between two stitches of x
                let mut inside = 0;
                for (i, s) in p.stitches.iter().enumerate().filter(|(_, s)| s.is(flags::TRIM)) {
                    let needle = |s: &&Stitch| s.flags & flags::COMMANDS == 0;
                    let (a, b) = (p.stitches[..i].iter().rev().find(needle), p.stitches[i..].iter().find(needle));
                    inside += usize::from(matches!((a, b), (Some(a), Some(b)) if a.object == 1 && b.object == 1));
                    let _ = s;
                }
                let t = Engine::new().object_trims(&d, "x", Some(pt(at.0, at.1))).unwrap();
                let cuts: Vec<&ObjectGap> = t.gaps.iter().filter(|g| g.cut).collect();
                assert_eq!(cuts.len(), inside, "gap {gap}, from {at:?}: {t:?}");
                assert_eq!([t.first.x, t.first.y], p.links[0].end, "gap {gap}, from {at:?}");
                assert!(cuts.iter().all(|g| g.fixed == (g.from.dist(g.to) > d.machine.trim_distance)), "{t:?}");
                // covered by an object sewn after it: only a way within the trim distance is sewn
                let mut c = d.clone();
                c.objects.push(line("c", "t", &[(-1.0, 0.0), (25.0 + gap, 0.0)]));
                let p = Engine::new().plan(&c);
                let sewn = p.stitches.iter().filter(|s| s.is(flags::TRIM)).count() - 1;
                assert_eq!(sewn, cuts.iter().filter(|g| g.fixed).count() + p.links.iter().filter(|l| l.kind == ConnectionKind::Trim).count(), "gap {gap}, from {at:?}");
                if gap == 2.0 {
                    assert_eq!(cuts.len(), usize::from(at.0 > 0.0), "from {at:?}");
                }
            }
        }
        assert!(Engine::new().object_trims(&Document::default(), "x", None).is_none());
    }

    #[test]
    fn object_trims_of_the_bench_line_and_of_a_layered_3d() {
        // NOVAstitch (module 0, B61 cause 7, with r): the line in two paths of the bench design f10 from nine
        // arrivals (three without a cut inside, six with one), and a layered 3D from either head: the ends and the
        // cuts of the plan
        let mut x = line("x", "t", &[(32.2, 23.0), (33.5, 25.2), (34.6, 27.4), (35.6, 29.6)]);
        x.paths.extend(line("y", "t", &[(36.6, 31.8), (37.6, 34.0), (38.6, 36.2)]).paths);
        let mut l3 = line("x", "t", &[(0.0, 0.0), (30.0, 0.0)]);
        l3.stitch = serde_json::from_value(serde_json::json!({ "type": "layered3d", "width": 8.0 })).unwrap();
        let around = |c: (f64, f64), h: (f64, f64)| {
            let mut v: Vec<(f64, f64)> = (0..8).map(|k| k as f64 * std::f64::consts::FRAC_PI_4).map(|a| (c.0 + (h.0 + 4.0) * a.cos(), c.1 + (h.1 + 4.0) * a.sin())).collect();
            v.push(c);
            v
        };
        let mut seen = Vec::new();
        for (obj, arrivals) in [(x, around((35.4, 29.6), (3.2, 6.6))), (l3, vec![(-6.0, 0.0), (36.0, 0.0)])] {
            for at in arrivals {
                let mut d = Document::default();
                d.threads = vec![thread("t", "#000000")];
                d.objects = vec![line("a", "t", &[(at.0 - 3.0, at.1), at]), obj.clone()];
                let p = Engine::new().plan(&d);
                let t = Engine::new().object_trims(&d, "x", Some(pt(at.0, at.1))).unwrap();
                assert_eq!([t.first.x, t.first.y], p.links[0].end, "from {at:?}");
                let end = p.stitches.iter().rev().find(|s| s.flags & (flags::COMMANDS | flags::TIE) == 0).unwrap();
                assert!(t.last.dist(pt(end.x, end.y)) < 1e-6, "from {at:?}: {t:?}, the plan ends at {}, {}", end.x, end.y);
                let trims = p.stitches.iter().filter(|s| s.is(flags::TRIM)).count() - 1 - usize::from(p.links[0].kind == ConnectionKind::Trim);
                let cuts = t.gaps.iter().filter(|g| g.cut).count();
                assert_eq!(cuts, trims, "from {at:?}: {t:?}");
                seen.push((cuts, t.first));
            }
        }
        assert_eq!(seen[..9].iter().filter(|c| c.0 == 0).count(), 3, "{seen:?}");
        assert!(seen[9].1.dist(seen[10].1) > 20.0, "the 3D begins at the head the thread comes to: {seen:?}");
    }

    #[test]
    fn a_visible_connection_over_the_sew_through_length_is_trimmed() {
        // NOVAstitch (contract rev 1891): Filum's 2 mm, fixed, is now the machine's
        // `sew_through` (3 mm by default) and the trim distance 10 mm by default
        let gap = |g: f64| plan(vec![line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), line("2", "a", &[(20.0 + g, 0.0), (40.0, 0.0)])]);
        // 2.5 mm across bare fabric: sewn through (up to 3 mm always)
        assert_eq!(trims(&gap(2.5)), 1, "only the end trims");
        // 6 mm across bare fabric: in view, cut
        assert_eq!(trims(&gap(6.0)), 2, "a trim between the lines, and the end");
        // 6 mm, but the next line runs back over it: hidden, sewn through
        let covered = plan(vec![line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), line("2", "a", &[(26.0, 0.0), (15.0, 0.0), (15.0, 10.0)])]);
        assert_eq!(trims(&covered), 1);
        // 12 mm, even covered: over the trim distance, cut
        let far = plan(vec![line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), line("2", "a", &[(32.0, 0.0), (15.0, 0.0), (15.0, 10.0)])]);
        assert_eq!(trims(&far), 2);
        // an object's own minimum jump wins
        let mut first = line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]);
        first.min_jump = Some(8.0);
        let set = plan(vec![first, line("2", "a", &[(26.0, 0.0), (40.0, 0.0)])]);
        assert_eq!(trims(&set), 1);
    }

    #[test]
    fn a_letterings_own_length_for_a_trim() {
        // NOVAstitch (contract rev 2553)
        let text = |mut o: Object, group: &str, over: Option<f64>| {
            o.lettering = Some(crate::model::Lettering { group: group.into(), trim_over: over });
            o
        };
        let gap = |g: f64, over: Option<f64>, other: &str| {
            let (a, b) = (line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), line("2", "a", &[(20.0 + g, 0.0), (60.0, 0.0)]));
            trims(&plan(vec![text(a, "g", over), text(b, other, over)]))
        };
        assert_eq!([gap(2.5, None, "g"), gap(6.0, None, "g")], [1, 2], "none: the design's 3 mm");
        assert_eq!([gap(0.8, Some(1.0), "g"), gap(2.5, Some(1.0), "g")], [1, 2], "1 mm: 2.5 mm over nothing is trimmed");
        assert_eq!([gap(6.0, Some(8.0), "g"), gap(9.0, Some(8.0), "g")], [1, 2], "8 mm: 6 mm is not");
        assert_eq!(gap(14.0, Some(15.0), "g"), 1, "more than the trim distance (10 mm) too");
        assert_eq!(gap(6.0, Some(8.0), "h"), 2, "from a lettering to another: the design's");
        // covered: as without it
        let back = |over| trims(&plan(vec![text(line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), "g", over), text(line("2", "a", &[(26.0, 0.0), (15.0, 0.0), (15.0, 10.0)]), "g", over)]));
        assert_eq!([back(None), back(Some(1.0))], [1, 1], "covered: sewn, whatever the length");
        // the object's own minimum jump wins
        let mut first = text(line("1", "a", &[(0.0, 0.0), (20.0, 0.0)]), "g", Some(1.0));
        first.min_jump = Some(8.0);
        assert_eq!(trims(&plan(vec![first, text(line("2", "a", &[(26.0, 0.0), (40.0, 0.0)]), "g", Some(1.0))])), 1);
        // as read from a design; resting; and never written
        let read = |nova: &str| serde_json::from_str::<Object>(&format!(r#"{{"id":"1","thread":"a","paths":[],"text":{{"group":"g","content":"x","nova":{nova}}}}}"#)).unwrap();
        assert_eq!(read(r#"{"trimOver":5}"#).lettering.as_ref().unwrap().trim_over, Some(5.0));
        assert_eq!(read(r#"{"trimOver":5,"trimOverRests":true}"#).lettering.as_ref().unwrap().trim_over, None);
        assert_eq!(read(r#"{"trimOver":"5"}"#).lettering.as_ref().unwrap().trim_over, None);
        assert!(!serde_json::to_string(&read(r#"{"trimOver":5}"#)).unwrap().contains("trimOver"));
    }

    /// Every command record (trim, stop, colour change, end) sits where the needle is.
    fn commands_at_the_needle(p: &StitchPlan) {
        let mut cur: Option<Point> = None;
        for (k, s) in p.stitches.iter().enumerate() {
            if s.flags & (flags::TRIM | flags::STOP | flags::COLOR_CHANGE | flags::END) != 0 {
                let c = cur.expect("a command before any stitch");
                assert!(c.dist(s.pos()) < 1e-9, "record {k} ({:#x}) at {:?}, the needle at {c:?}", s.flags, s.pos());
            } else {
                cur = Some(s.pos());
            }
        }
    }

    #[test]
    fn the_trim_after_a_shape_lock_is_at_the_needle() {
        for style in [LockStyle::Arrow, LockStyle::Star, LockStyle::Zigzag, LockStyle::HalfStitch, LockStyle::BackForth] {
            let d = Document {
                threads: vec![thread("a", "#000000"), thread("b", "#ff0000")],
                objects: vec![line("1", "a", &[(55.0, 0.0), (0.0, 0.0)]), line("2", "a", &[(0.0, 30.0), (55.0, 30.0)]), line("3", "b", &[(0.0, 60.0), (55.0, 60.0)])],
                machine: MachineSettings { lock_end: style, ..Default::default() },
                ..Default::default()
            };
            let p = crate::Engine::new().plan(&d);
            commands_at_the_needle(&p);
            assert_eq!(trims(&p), 2, "{style:?}");
        }
    }

    #[test]
    fn the_plan_knows_where_the_basting_ends() {
        let objects = vec![line("1", "a", &[(0.0, 0.0), (20.0, 0.0)])];
        assert_eq!(plan(objects.clone()).basting, None, "no basting");
        let d = Document {
            threads: vec![thread("a", "#000000")],
            objects,
            options: DesignOptions { basting: Basting::Box, ..Default::default() },
            ..Default::default()
        };
        let p = crate::Engine::new().plan(&d);
        let (a, b) = p.basting.expect("basting");
        assert_eq!(a, 0);
        // the basting has no object; the line's stitches come after it
        assert!(p.stitches[a..b].iter().all(|s| s.object == u32::MAX));
        assert!(p.stitches[b..].iter().any(|s| s.object == 0 && s.is_stitch()));
        assert!(p.stitches[a..b].iter().filter(|s| s.is_stitch()).count() > 10, "the box around the design");
    }
}

/// NOVAstitch (contract, «b, parte 2», 18/11): the object's `link` to the next
/// one, and the connections the plan reports to the interface.
#[cfg(test)]
mod link_tests {
    use super::*;
    use crate::geom::pt;
    use crate::model::*;

    fn line(id: &str, thread: &str, a: [f64; 2], b: [f64; 2]) -> Object {
        let mut o: Object = serde_json::from_value(serde_json::json!({ "id": id, "name": id, "thread": thread, "paths": [], "stitch": { "type": "running" } })).unwrap();
        o.paths = vec![SubPath::polyline(&[pt(a[0], a[1]), pt(b[0], b[1])], false)];
        o
    }
    fn fill(id: &str, x: f64, y: f64, s: f64) -> Object {
        let mut o = line(id, "t", [0.0, 0.0], [1.0, 0.0]);
        o.paths = vec![SubPath::polyline(&[pt(x, y), pt(x + s, y), pt(x + s, y + s), pt(x, y + s)], true)];
        o.stitch = StitchParams::Fill(FillParams { underlay: false, ..Default::default() });
        o
    }
    fn doc(objects: Vec<Object>) -> Document {
        let th = |id: &str, c: &str| Thread { id: id.into(), name: id.into(), color: c.into(), brand: "".into(), code: "".into(), weight: None, yarn: None };
        Document { threads: vec![th("t", "#000000"), th("u", "#cc1219")], objects, ..Default::default() }
    }
    /// Two lines 10 mm apart on the same row: a ends at (30, 0), b starts at (40, 0).
    fn pair(link: Option<ObjectLink>, b_thread: &str) -> Document {
        let mut a = line("a", "t", [0.0, 0.0], [30.0, 0.0]);
        a.link = link;
        doc(vec![a, line("b", b_thread, [40.0, 0.0], [70.0, 0.0])])
    }
    fn count(plan: &StitchPlan, f: u8) -> usize {
        plan.stitches.iter().filter(|s| s.is(f)).count()
    }
    /// The records between a's last stitch at (30, 0) and b's first at (40, 0).
    fn between(plan: &StitchPlan) -> Vec<Stitch> {
        let s = &plan.stitches;
        let i = s.iter().rposition(|x| x.object == 0 && x.is_stitch() && (x.x - 30.0).abs() < 1e-6).unwrap();
        let j = s.iter().position(|x| x.object == 1 && x.is_stitch() && (x.x - 40.0).abs() < 1e-6).unwrap();
        s[i..=j].to_vec()
    }

    #[test]
    fn a_file_without_link_reads_none_and_writes_none() {
        let o = line("a", "t", [0.0, 0.0], [1.0, 0.0]);
        assert_eq!(o.link, None);
        assert!(serde_json::to_value(&o).unwrap().get("link").is_none(), "absent stays absent");
        let j: Object = serde_json::from_value(serde_json::json!({ "id": "x", "name": "x", "thread": "t", "paths": [], "link": "join" })).unwrap();
        assert_eq!(j.link, Some(ObjectLink::Join));
        let j: Object = serde_json::from_value(serde_json::json!({ "id": "x", "name": "x", "thread": "t", "paths": [], "link": "jump" })).unwrap();
        assert_eq!(j.link, Some(ObjectLink::Jump));
    }

    #[test]
    fn automatic_as_filum_trims_a_long_gap() {
        let plan = Engine::new().plan(&pair(None, "t"));
        assert_eq!(count(&plan, flags::TRIM), 2, "a trim between the two and the final one");
    }

    #[test]
    fn join_sews_through_whatever_the_distance() {
        let plan = Engine::new().plan(&pair(Some(ObjectLink::Join), "t"));
        assert_eq!(count(&plan, flags::TRIM), 1, "only the final trim");
        let mid = between(&plan);
        assert!(mid.iter().all(|s| s.flags == 0), "no jump, trim or lock stitches between: {mid:?}");
        assert!(mid.windows(2).all(|w| w[0].pos().dist(w[1].pos()) <= 2.5 + 1e-9), "running stitches of 2.5 mm at most");
        assert!(mid.len() >= 5, "10 mm in stitches of 2.5 mm: {}", mid.len());
    }

    #[test]
    fn jump_skips_the_trim_and_keeps_the_locks() {
        let auto = Engine::new().plan(&pair(None, "t"));
        let plan = Engine::new().plan(&pair(Some(ObjectLink::Jump), "t"));
        assert_eq!(count(&plan, flags::TRIM), 1, "no trim after a, only the final one");
        assert!(plan.stitches.iter().any(|s| s.is(flags::JUMP) && (s.x - 40.0).abs() < 1e-6), "a jump to b's start");
        assert_eq!(count(&plan, flags::TIE), count(&auto, flags::TIE), "the locks of a trim: a's tie-off, b's tie-in");
    }

    #[test]
    fn a_colour_change_after_the_object_wins_over_link() {
        for link in [ObjectLink::Join, ObjectLink::Jump] {
            let plan = Engine::new().plan(&pair(Some(link), "u"));
            assert_eq!(count(&plan, flags::COLOR_CHANGE), 1, "{link:?}: the colour changes");
            assert!(between(&plan).iter().any(|s| s.is(flags::JUMP)), "{link:?}: nothing sewn between the colours");
            assert_eq!(plan.links[0].kind, ConnectionKind::ColorChange);
        }
    }

    #[test]
    fn trim_after_and_stop_after_win_over_link() {
        let mut d = pair(Some(ObjectLink::Join), "t");
        d.objects[0].trim_after = true;
        let plan = Engine::new().plan(&d);
        assert_eq!(count(&plan, flags::TRIM), 2);
        assert_eq!((plan.links[0].kind, plan.links[0].manual), (ConnectionKind::Trim, true));
    }

    #[test]
    fn the_plan_reports_each_connection() {
        let kind = |d: &Document| {
            let p = Engine::new().plan(d);
            assert_eq!(p.links.len(), 1, "one connection between two objects");
            (p.links[0].kind, p.links[0].manual, p.links[0].visible, p.links[0].from, p.links[0].to)
        };
        assert_eq!(kind(&pair(None, "t")), (ConnectionKind::Trim, false, true, 0, 1), "automatic: a trim (the 10 mm would show)");
        assert_eq!(kind(&pair(Some(ObjectLink::Join), "t")), (ConnectionKind::Sew, true, true, 0, 1), "join by hand, and it shows (nothing covers it)");
        assert_eq!(kind(&pair(Some(ObjectLink::Jump), "t")), (ConnectionKind::Jump, true, true, 0, 1));
        // a short gap is sewn through by Filum: automatic, and too short to show
        let near = doc(vec![line("a", "t", [0.0, 0.0], [30.0, 0.0]), line("b", "t", [30.8, 0.0], [60.0, 0.0])]);
        assert_eq!(kind(&near), (ConnectionKind::Sew, false, false, 0, 1));
        // a join that a fill sewn later covers does not show
        let mut a = line("a", "t", [0.0, 0.0], [30.0, 0.0]);
        a.link = Some(ObjectLink::Join);
        let covered = Engine::new().plan(&doc(vec![a, line("b", "t", [40.0, 0.0], [70.0, 0.0]), fill("c", 28.0, -3.0, 14.0)]));
        assert!(!covered.links[0].visible, "covered by c: {:?}", covered.links[0]);
        let p = &covered.links[0];
        assert!((p.start[0] - 30.0).abs() < 1e-6 && (p.end[0] - 40.0).abs() < 1e-6, "from a's end to b's start: {p:?}");
    }
}
