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
