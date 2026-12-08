# HTML apps

Small phone-friendly web apps, hosted on GitHub Pages.

| App | Link | Folder |
|---|---|---|
| Noughts & Crosses | https://rlr273.github.io/html-app/ | (top level) |
| Car Checks | https://rlr273.github.io/html-app/car-checks/ | `car-checks/` |

## Car Checks

Tracks when your car's MOT, tax, insurance, servicing, tyre and fluid checks, and cleaning were last done, and shows when each is next due. It has five tabs along the bottom:

- **Dashboard**: red / amber / green totals, a colour-coded light for every check, and a place to add dates for checks that don't have one yet
- **Overdue** (red), **Upcoming** (amber, due soon) and **In date** (green): the checks in each state, where you can tap **Done today** or pick a date
- **Settings**: change how often routine checks come round (legal and admin ones are fixed), choose when a check turns amber, and save or restore a backup file

Your dates are saved on the phone (localStorage) and never leave it. The app works offline and can be added to the home screen.

Files: `car-checks/index.html` (layout), `css/style.css` (look), `js/app.js` (the list of checks, due-date maths and saving), `sw.js` (offline), `manifest.webmanifest` and `icons/` (installing on a phone).

# Noughts & Crosses

A noughts and crosses (tic-tac-toe) game you play against the computer, built with plain HTML, CSS and JavaScript.

**Play it:** https://rlr273.github.io/html-app/

## Features

- You play X, the computer plays O
- Three difficulty levels: Easy (random moves), Medium (sometimes smart), Hard (never loses)
- You and the computer take turns going first
- Running score of wins, losses and draws
- Works on phones: add it to your home screen to use it like an app
- Works offline once it has been opened
- Custom app icon: a gorilla punching a shark

## Project structure

```
index.html     The page layout: board, buttons and scores
css/style.css  The look: colours, sizes and spacing
js/app.js      The game: rules, computer player and score keeping
sw.js          Service worker: saves the app so it works offline
manifest.webmanifest  App name, colours and icons for installing on a phone
icons/         The app icon (icon.svg is the original drawing)
```

## Running it locally

Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

Then visit http://localhost:8000.
