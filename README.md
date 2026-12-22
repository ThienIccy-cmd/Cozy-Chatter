 <div align="center">

# Cozy Chatter

**Your people. Your spaces. One cozy place to talk.**

A desktop-first community messaging experience, built for thoughtful conversations and beautifully organized spaces.

<br />

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Tauri](https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri&logoColor=black)](https://v2.tauri.app/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
![Status](https://img.shields.io/badge/Status-Prototype-orange?style=flat-square)

<br />

**[Overview](#overview) · [Features](#features) · [Tech Stack](#tech-stack) · [Getting Started](#getting-started)**

<br />

<img src="docs/assets/demo.gif" width="100%" alt="Cozy Chatter application preview" />

<sub>Cozy Chatter — Desktop community messaging prototype</sub>

</div>

---

## Overview

Cozy Chatter is a desktop messaging application concept built around communities, workspaces, channels, friends, and direct conversations.

Combining the flexibility of **React 19** with the lightweight native capabilities of **Tauri 2**, the project explores what a modern desktop community platform can feel like.

The experience focuses on intuitive navigation, thoughtful interaction design, and a consistent visual language across the application.

> **Project status:** Cozy Chatter is currently a frontend and interaction prototype powered by seeded demo data. Production authentication, persistent storage, real-time messaging, and media communication are not yet implemented.

## Features

### Workspace & Navigation

- Workspace creation with starter templates.
- Dedicated server and channel navigation.
- Text and voice channel interfaces.
- Private-channel indicators.
- Member sidebar and invitation interface.
- Quick switcher for navigating workspaces, channels, and conversations.

### Messaging Experience

- Channel conversations and direct messages.
- One-to-one and group conversations.
- Message replies, editing, deletion, and pinning.
- Emoji reactions and sticker picker.
- Image and file attachment previews.
- Sending, failed-message, and retry states.
- Message grouping, timestamps, and unread separators.

### Friends & Notifications

- Online, all, pending, and blocked friend views.
- Demo friend requests and acceptance flows.
- Direct conversations with friends.
- Unread counts and mention indicators.
- Notification cards with quick reply, mute, and dismiss interactions.

### Desktop Experience

- Native desktop application powered by Tauri 2.
- Custom frameless window layout.
- Dark and light themes.
- Keyboard shortcuts and quick navigation.
- Connection-state feedback.
- Development-only offline simulation.

### Voice Room Interface

- Dedicated voice-room screen.
- Participant and speaking indicators.
- Mute and deafen controls.
- Camera and screen-sharing interface controls.

**Note:** Voice, camera, and screen-sharing features currently demonstrate UI states only. They do not capture or transmit actual media.

---

## Application Preview

Screenshots and recordings are intended to showcase the actual application interface.

<div align="center">

### Auth Screen

<img width="1919" height="1151" alt="image" src="https://github.com/user-attachments/assets/2bbd3eb7-ad11-435f-adbc-f479e53ba041" />

### Messaging

<img width="1919" height="1152" alt="image" src="https://github.com/user-attachments/assets/07214929-93ec-4256-8604-a3c9624bd9fc" />

### Friends & Direct Messages

<img width="1919" height="1148" alt="image" src="https://github.com/user-attachments/assets/59160065-1a16-4844-8127-6e7fe0df0fbc" />

### Voice Room

<img width="1919" height="1152" alt="image" src="https://github.com/user-attachments/assets/1ca1d795-4a58-477f-afe5-8ddd579ec5a0" />

</div>

---

## Tech Stack

| Layer | Technology |
|---|---|
| Desktop Runtime | [Tauri 2](https://v2.tauri.app/) |
| Frontend Framework | [React 19](https://react.dev/) |
| Build Tool | [Vite 8](https://vite.dev/) |
| Native Layer | Rust |
| Icons | [Lucide React](https://lucide.dev/) |
| Emoji Picker | [Emoji Mart](https://github.com/missive/emoji-mart) |
| Typography | Poppins via Fontsource |

---

## Getting Started

### Prerequisites

Make sure you have the following installed:

- [Node.js](https://nodejs.org/) and npm.
- [Rust](https://www.rust-lang.org/tools/install).
- [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/).

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/ThienIccy-cmd/Cozy-Chatter.git

cd Cozy-Chatter
```

**2. Install dependencies**

```bash
npm install
```

**3. Start the frontend development server**

```bash
npm run dev
```

Open the local URL provided by Vite.

The development server is configured to use port `1420`.

**4. Launch the desktop application**

```bash
npm run tauri dev
```

Tauri automatically starts the Vite development server and launches the desktop application.

---

## Build & Production

Build the frontend:

```bash
npm run build
```

Build the desktop application:

```bash
npm run tauri build
```

Preview the production frontend locally:

```bash
npm run preview
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + K` / `Cmd + K` | Open quick switcher |
| `↑` / `↓` | Navigate quick-switcher results |
| `Enter` | Open selected result or send a message |
| `Shift + Enter` | Insert a new line |
| `Ctrl + M` / `Cmd + M` | Toggle microphone state |
| `Esc` | Close quick switcher or cancel reply/edit mode |
| `Ctrl + Shift + O` | Toggle simulated offline mode in development |

---

## Project Structure

```text
Cozy-Chatter/
├── public/
├── docs/
│   └── assets/
│       ├── demo.gif
│       ├── workspace.png
│       ├── messaging.png
│       ├── friends.png
│       └── voice-room.png
├── src/
│   ├── components/
│   │   ├── auth/
│   │   ├── chat/
│   │   ├── common/
│   │   ├── home/
│   │   ├── layout/
│   │   ├── members/
│   │   ├── modals/
│   │   ├── notifications/
│   │   └── voice/
│   ├── data/
│   ├── hooks/
│   ├── overlays/
│   ├── utils/
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── src-tauri/
│   ├── icons/
│   ├── src/
│   ├── Cargo.toml
│   └── tauri.conf.json
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

---

## Current Implementation

Cozy Chatter is still under development. The following table distinguishes the current prototype from the infrastructure required for a production messaging application.

| Component | Current Status |
|---|---|
| Authentication | Demo session using browser `localStorage`; no real account verification |
| Workspaces & Channels | Seeded data and frontend state |
| Messages | Local frontend state; no database persistence |
| Notifications | Scripted demo events |
| Attachments | Local browser previews using object URLs |
| Connection Status | Browser online/offline events and development simulation |
| Voice & Video | Interface simulation only |
| Screen Sharing | Interface simulation only |
| Native Backend | Minimal Tauri and Rust application shell |

**Important:** The current sign-in flow is not production authentication. Messages and workspace changes are not synchronized between users or persisted in a database.

---

## Roadmap

The following milestones represent the planned development direction.

- [ ] Implement real authentication and account management.
- [ ] Introduce database persistence for users, workspaces, channels, and messages.
- [ ] Build real-time messaging and presence.
- [ ] Implement cross-device synchronization.
- [ ] Add secure file uploads and attachment storage.
- [ ] Integrate WebRTC for voice and video communication.
- [ ] Implement actual screen sharing.
- [ ] Add automated testing and desktop release workflows.

---

## Contributing

Contributions, ideas, and constructive feedback are welcome.

1. Fork the repository.
2. Create a feature branch:

   ```bash
   git switch -c feature/your-feature
   ```

3. Implement your changes.
4. Verify the application:

   ```bash
   npm run dev
   ```

5. Submit a pull request with a clear description and relevant screenshots for UI changes.

For larger changes, consider opening an issue first to discuss the proposed direction.

---

<div align="center">

### Made to make conversations feel a little more at home.

**Cozy Chatter**

<sub>Built with React, Tauri, and a little attention to detail.</sub>

<br />

[GitHub Repository](https://github.com/ThienIccy-cmd/Cozy-Chatter)

</div>
