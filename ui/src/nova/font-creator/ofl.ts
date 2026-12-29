// The SIL Open Font License 1.1, whole (module k; module t's first fonts, 06/12): the OFL asks a font made
// from an OFL font to carry its copyright notice and the licence's whole text (OFL 1.1, conditions 2 and
// 4). LICENSE is written as the OFL's own OFL.txt is: the copyright lines, the notice, the licence.

/** Is this licence (font.json's font_license) the SIL Open Font License? */
export const isOfl = (license: unknown): boolean => /\bOFL\b|open\s*font\s*licen[cs]e/i.test(String(license ?? ""));

/** The notice before the licence, as in OFL.txt. */
export const OFL_NOTICE = "This Font Software is licensed under the SIL Open Font License, Version 1.1.\nThis license is copied below, and is also available with a FAQ at:\nhttps://openfontlicense.org\n";

/** The licence's text, from its title to its end (SIL, OFL 1.1, 26 February 2007). */
export const OFL_1_1 = `-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font
creation efforts of academic and linguistic communities, and to
provide a free and open framework in which fonts may be shared and
improved in partnership with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply to
any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software
components as distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to,
deleting, or substituting -- in part or in whole -- any of the
components of the Original Version, by changing formats or by porting
the Font Software to a new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed,
modify, redistribute, and sell modified and unmodified copies of the
Font Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components, in
Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the
corresponding Copyright Holder. This restriction only applies to the
primary font name as presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created using
the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
`;

/**
 * The copyright lines of a licence text (an OFL.txt, a LICENSE written here): the lines before the OFL's
 * notice or the licence itself that name a copyright. Empty: none.
 * NOVAstitch (module q, data, Architect, B209): with the OFL's notice below them, the lines after the first one too: a
 * notice may go on to the next line («with Reserved Font Name …») or name who else worked on the font.
 */
export function copyrightLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const stop = lines.findIndex((l) => /^This Font Software is licensed|^-{10,}|^SIL OPEN FONT LICENSE/i.test(l.trim()));
  const names = (l: string) => /copyright|\(c\)|©/i.test(l);
  if (stop < 0) return lines.map((l) => l.trim()).filter(names);
  const head = lines.slice(0, stop).map((l) => l.trim());
  const first = head.findIndex(names);
  // «Original font: …» is written again from the font's own data
  return first < 0 ? [] : head.slice(first).filter((l) => l && !/^Original font: /.test(l));
}
