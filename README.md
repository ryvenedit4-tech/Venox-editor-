# VENOX EDITOR

VENOX is a mobile-friendly browser video editor built with vanilla HTML, CSS and JavaScript.

## Current editing features

- Import multiple video files into one sequential editing timeline.
- Select clips, split at the playhead, reorder clips and delete clips.
- Set an individual in/out range for each clip.
- Preview the sequence and scrub through the complete timeline.
- Import a separate music/audio file.
- Add a text overlay and adjust text size.
- Adjust brightness, contrast, saturation and blur.
- Export the edited sequence as WebM when the browser supports MediaRecorder and canvas capture.

## Run / deploy

Open `index.html` in a modern browser or deploy the repository root with GitHub Pages.

## Mobile editing improvements\n\n- Touch-friendly clip reordering: press and hold a clip, then drag it over another clip.\n- Large clip cards and a horizontally scrollable timeline on phones.\n- Left/right move buttons remain available as a reliable alternative to dragging.\n- Split clips share their source media safely; deleting one split segment no longer revokes the media URL used by its sibling.\n\n## Mobile notes

Use the latest Chrome where possible. Video decoding, canvas capture, audio capture and MediaRecorder support depend on the device and browser. On phones with limited memory, work with shorter clips and close other tabs. Export runs in real time; keep the editor tab open until the download starts.

## Current limitations

This is a lightweight browser editor, not yet a full non-linear editor. Clips currently play sequentially on one video track; advanced overlapping layers, keyframes, transitions, LUT loading, and MP4 encoding are not implemented. WebM export availability varies by browser.
