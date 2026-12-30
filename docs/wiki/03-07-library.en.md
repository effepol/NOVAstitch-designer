# 3.7 Shapes from the library

The library holds the base shapes for patches and badges: **Rectangle**, **Circle**, **Oval**, **Shield**, **Hexagon**. A library shape goes into the hoop ready to use: a fill, with a satin border around it, at the size you choose.

## Where it is

The base shapes are in the **Patch** panel, in the left panel.

1. Open **View ▸ Patch**: the panel is added to the tabs of the left panel, with a shield icon.
2. The first section of the panel is **Base shapes**.

## Inserting a shape

1. In the **Base shapes** section choose the **Shape**. Except for the **Rectangle**, the **Height** changes by itself: it keeps the shape's proportions, starting from the **Width** typed.
2. Type **Width** and **Height** in mm.
3. For the rectangle, choose the **Corner radius**.
4. Choose the **Satin border**: the width of the satin column around the shape. With border 0 the shape is inserted without a border.
5. Press **Insert in the hoop**.

The **Object ▸ Insert shape from the library…** menu also opens the **Patch** panel, where you choose the shape and the sizes.

| Option | Values | At the start |
|---|---|---|
| **Shape** | Rectangle, Circle, Oval, Shield, Hexagon | Rectangle |
| **Width** | from 5 mm up | 80 mm |
| **Height** | from 5 mm up | 50 mm |
| **Corner radius** | rectangle only; at most half the short side | 6 mm |
| **Satin border** | from 0 to 12 mm | 2 mm |

The sizes last while the program stays open; when it opens again they are back to the starting ones.

## What you get

- A **fill** with the chosen shape, in the centre of the hoop, exactly as wide and as tall as you typed. Its name is the shape's.
- If the border is more than 0, a second **satin** object along the same outline, as wide as the border, named after the shape plus «· border».
- Two new threads: blue for the fill, gold for the border. If the design already has a thread of the same colour, it uses that one.
- The two objects are in a **group** named after the shape, and stay selected: you can move them together at once.

Everything is undone with a single `Ctrl+Z`. Colours and stitch settings are then changed as for any object.

The shape is fitted to the width and height typed: if you change the **Height** after choosing the shape, an 80 × 50 mm **Circle** becomes an oval. For a true circle type the same value in **Width** and **Height**.

The shapes' licence (CC0, free of any restriction) is written at the bottom of the section.

## Example: a 70 × 85 mm shield

![The 70 × 85 mm shield, with the Patch panel rows](images/03-07-esempio-scudo.en.png)

1. **View ▸ Patch**.
2. **Shape**: Shield; **Width** `70`; **Height** `85`; **Satin border** `3`.
3. **Insert in the hoop**.
4. To change only the border's colour, pick it with `Alt`+click (it is inside the group) and change its thread in the properties panel.
5. Draw the subject of the badge inside the shield.

## Common mistakes

- **«I chose Circle and got an oval».** Width and height differ: type the same value.
- **«I can't find the library».** The **Patch** panel opens from **View ▸ Patch**.
- **«I don't want the border».** Type `0` in **Satin border**.
