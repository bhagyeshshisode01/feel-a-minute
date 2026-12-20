# Feel a Minute

An oddbloop toy. Press start, then press stop when you *feel* that exactly 60 seconds have passed. There's no clock and no counting.

## Modes
- **Calm:** just you and a breathing, blinking blob.
- **Sabotage:** a spinning spiral, a clock hand that runs at the wrong speed, off-beat ticks, a giant fake counter and full-screen number flashes.

## After you stop
- A stopwatch sweeps to where you stopped, and a red arc shows the gap to 60 seconds.
- A verdict, from "Atomic clock" to "That was not a minute. That was a vibe."
- Your last 10 tries, saved in your browser.
- A copyable result that includes the link to play.

## Tech
One static `index.html` with no build step. It deploys as-is on Vercel, GitHub Pages or any static host.

The "Everyone's minute" crowd chart uses the claude.ai artifact database. It's live only on claude.ai, until a hosted API is added.
