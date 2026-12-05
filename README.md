# 🎄 Christmas Photo Booth

A photo booth web app I made for our House Church Christmas party.
Put an iPad (or a laptop) on a stand, open the website, and guests can take photo strips, add them to Christmas frames, and get them on their own phones with a QR code.

**Try it:** [christmas-booth-alpha.vercel.app/en](https://christmas-booth-alpha.vercel.app/en)

<p>
  <img src="docs/images/home.png" alt="Home screen" width="49%" />
  <img src="docs/images/choose-frame.png" alt="Choosing a frame" width="49%" />
</p>

## What it does

- **Take photos.** Type your name, pick a frame, and press START. The booth takes 6 photos with a 5 second countdown each.
- **Make a strip.** Pick your favorite shots and drop them into a 4 photo or 3 photo strip. You can zoom, move, and swap photos, and add a filter.
- **Group 3×3 grid.** Mix photos from different people into one big group picture.
- **Get it on your phone.** Scan the QR code to save the photo (and a short video) on your phone. Files are deleted after 24 hours.
- **Party album.** One QR code shows everyone's photos from the night.
- **Phone remote.** Scan a QR code with a second phone and it becomes a shutter button. Press it and the photo is taken right away, no need to wait for the countdown.
- **Bring your own photos.** Add pictures from the device's photo library (for example, sent by AirDrop) and use them in a frame.
- **Korean and English.** KO / EN switch on the home screen. Korean is the default, and `/en` opens in English.
- **Works offline.** Photos are saved on the device, so the booth keeps working even if the Wi-Fi drops.

<p>
  <img src="docs/images/editor.png" alt="Placing photos into a frame" width="66%" />
  <img src="docs/images/remote.png" alt="Phone remote" width="25%" />
</p>

## The frames

All frame art is my own design, made in Canva.
There are 3 themes (Merry Christmas, House Church, Happy Birthday Jesus) in 4 photo and 3 photo sizes, plus a 3×3 group frame.

![All six strip frames](docs/images/frames.jpg)

<img src="docs/images/grid.jpg" alt="3x3 group frame" width="45%" />

### Before and after

I used AI to help write the code, but I did not want the look of the booth to come from AI.
The first version had frames drawn in code by AI. I redesigned every frame myself in Canva, and the app now uses my artwork.

![Before: AI first draft. After: my own Canva designs](docs/images/before-after.png)

## What I designed and changed

These are the details I decided on and changed while building it:

**Design**
- Designed all 7 frames in Canva, and made the photo slots match the app's layout exactly.
- Designed the "Christmas Photo Booth" title on the home screen in Canva.
- Made the empty slots on the House Church frame darker, because they blended into the lemon background.
- Put the frames in the order I wanted: Merry Christmas, House Church, Happy Birthday Jesus.
- Designed the link preview card (the image that shows up when you share the link), with 🎄 ✨ 🎁 and my copyright line.
- Added "© Gona · Made with 🧡 for HC" at the bottom of the home screen.

**How it works for guests**
- Added an English version, because Australian friends will use it too.
- Changed the phone remote so pressing it takes the photo right away. If nobody presses it, the booth still shoots after 5 seconds.
- Changed the remote's wording to "Connected to the photo booth" (not "the iPad"), since it can run on a laptop too.
- Pressing Back in the middle of a shoot now throws the photos away and goes straight to the home screen.
- Replaced the shutter sound with a real camera shutter recording.
- Changed the settings gear into a clear "📱 Remote setup" button.
- Fixed the frame cards so they don't get cut off on phones.
- Added a way to bring in photos from the photo library.

## How it is built

- **App:** React + TypeScript + Vite, installable as a web app (PWA) on the iPad home screen.
- **Frames:** Drawn on an HTML canvas. My Canva PNGs sit on top of the photos, with the photo slots cut out as transparent holes.
- **Saving on the device:** IndexedDB, so nothing is lost if the internet goes down.
- **Sharing:** Supabase Storage for the 24 hour downloads and the party album, and Supabase Realtime for the phone remote.
- **Hosting:** Vercel, with a daily job that deletes old files.

## Run it yourself

```bash
npm install
npm run dev
```

To turn on QR downloads and the phone remote, create a Supabase project, run `supabase/setup.sql`, and add these to `.env.local`:

```bash
VITE_SUPABASE_URL=your-project-url
VITE_SUPABASE_ANON_KEY=your-anon-key
```

For the daily cleanup on Vercel, also set `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` in the Vercel project settings.
The app also works without Supabase. You just won't have QR downloads or the phone remote.

## Credits

- Design, frames, and all product decisions: **Gona**
- Code written with help from Claude Code (AI)
- Fonts: Fredoka, Caveat, Jua (Google Fonts)

© 2026 Gona. Made with 🧡 for HC.
