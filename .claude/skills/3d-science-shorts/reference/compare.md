# Test and rank: the compare short

Some science shorts tell no single event. They try the same action two or three ways, make a hidden thing visible, measure each try and end on the one the viewer should use. This guide covers that shape and the compare shot that holds the tries side by side.

The timing below comes from a frame-by-frame study of one short of this type: 25 seconds, 73 spoken words, 17 camera setups and three plain cuts. Treat the numbers as a starting point for your own story.

## Plan the beats

| Beat | Seconds | What the viewer sees | Words |
| --- | --- | --- | --- |
| First try starts | 0 to 2.5 | The action is already happening. A second view shows the hidden thing from an angle only a film can take, such as up through the glass. | Name the test and the hidden thing in one line. |
| Try one | 2.5 to 4.5 | Two people, then a push to the contact point. The hidden thing moves from one surface to the other. | One line. |
| Try two | 4.5 to 7 | The same set, the second action. | "Now they did the same thing for" and the name. |
| Try three | 7 to 9 | The same set, the third action, shown fastest. | "And finally" and the name. |
| Compare | 9 to 11.5 | All tries in one frame, each showing its marked surface. Build it with the command below. | The question the test answers. |
| Measure | 11.5 to 13.5 | The tool that takes the sample, then an extreme close view of the hidden thing. | How it was measured. |
| Results | 13.5 to 21 | One shot per try in the same framing, most to least. The result grows and a number lands on the spoken word. Hold the winner about four seconds. | One short line per try. |
| Use it | 21 to 25 | The winning action aimed at the lens, then a low two-shot that can loop into the opening. | Tell the viewer what to do. |

Write 65 to 75 words for 25 seconds. Order the results so the winner comes last and gets the longest hold. Read two sources for every measured value, as in the main guide, and write each one in `sources.md` with its unit.

## Keep the tries apart at phone size

- Give the hidden thing one strong colour and use that colour for nothing else in the film. The viewer then reads the amount of colour as the amount of the thing.
- Give each try one clear difference in clothing or props, and keep it through every shot of that try.
- Use a plain seamless backdrop with a soft bright patch behind the contact point. Raise its saturation as the tests go on, so the last try is the most vivid.
- Frame the three result shots the same way. Only the amount should change between them.
- Put every spoken noun on screen while it is said. If the line names the glove, the glove fills the frame.

Describe these in the `style` line and in each shot's `image` text so the picture prompts carry them.

## Build the compare shot

Make the other pictures first. Skip the compare shot's own number when you make pictures in the image app. Then build it from shots that already exist.

```sh
python scripts/panels.py PROJECT 3 5 7 --shot 9 --layout fan
```

The numbers after `PROJECT` are the shots to reuse, in reading order. Here `shots/s03.png`, `shots/s05.png` and `shots/s07.png` become the three panels of shot 9. To use pictures made only for the panels, put them in `PROJECT/panels` and give their file names instead of numbers. Use two or three sources.

| Layout | Shape | Use it for |
| --- | --- | --- |
| `rows` | Bands stacked top to bottom. The default. | Wide actions such as two hands meeting. |
| `columns` | Tall strips side by side. | Standing figures. |
| `fan` | Slanted panels that spread from a point above the frame. With three sources the middle one is widest at the base. | The closest match to the studied short. |

Each panel shows part of its source at full size, so choose what sits in the middle. `--focus 0.5,0.4` centres the point half way across and 40% down the source. Give it once for all panels or once per source in the same order. `--zoom 1.3` crops closer.

The command writes two files.

- `shots/s09.png` is the finished compare picture.
- `clips/s09.mp4` is an eight-second clip in which each panel rises from its own base in 0.4 seconds, 0.12 seconds apart, and then holds.

Add `"clip_start": 0` to that shot in `plan.json` so the edit opens on the first frame of the rise. Use `--seconds` for a shot longer than eight seconds, `--grow` and `--stagger` to change the rise, `--still-only` for the picture alone and `--replace` to back up and replace earlier files. The earlier files go to the work folder that the command prints.

## Put the numbers on the results

Use a [counter](edit.md#animate-a-measured-value) on each result shot and set `word` to the spoken word that names the amount. Write shares as percentages. A half becomes a count to 50 with the unit `%`, and a tenth becomes a count to 10.

```json
{
  "overlays": [
    {"type": "counter", "from": 100, "to": 50, "unit": "%", "label": "as much", "word": "half"}
  ]
}
```

Take each value from your sources. Check that the number holds long enough to read and that it sits clear of the result itself.

## Check the compare shot

Open `shots/s09.png` at full size and at phone size. Cover the caption area and confirm that each try can still be told apart. Mark each panel's contact point with an `avoid` box on the finished picture so captions and counters stay clear of it. Watch the first second of the edit and confirm that the panels finish rising before the first caption of that shot ends.

The compare shot belongs to the stills route. The local 3D renderer draws one scene per shot.
