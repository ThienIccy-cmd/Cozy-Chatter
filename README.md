
<div align="center">
  <h1>☁️ Cozy Chatter</h1>
  <p><strong>Your people. Your spaces. One cozy place to talk.</strong></p>
  <p>A desktop-first community chat prototype built for thoughtful conversations and beautifully organized spaces.</p>
  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
    <img src="https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri 2" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Status-Prototype-orange?style=flat-square" alt="Prototype status" />
  </p>
</div>

---

## ✨ About

**Cozy Chatter** is a desktop messaging experience designed around communities, channels, friends, and direct conversations. It pairs a React interface with **Tauri 2** to explore a lightweight native desktop experience without giving up the flexibility of the web stack.

The project currently focuses on the interaction design and frontend experience: navigating workspaces, composing messages, managing conversations, and exploring voice-room controls. It is a **frontend prototype** with seeded demo data—not yet a production messaging service.

## 🧩 What you can explore

### Workspace & channels
- A server rail and dedicated channel navigation.
- Create workspaces from starter templates and add text or voice channels.
- Switch between servers, channels, and your personal home area.
- Private-channel indicators, member sidebar, and invitation interface.

### Messaging
- Channel conversations and one-to-one or group direct messages.
- Message replies, editing, deletion, pinning, and emoji reactions.
- Emoji and sticker pickers, plus image/file attachment previews.
- Sending, failed-message, and retry states in the channel composer.
- Message grouping, timestamps, unread separators, and jump-to-latest behavior.

### Friends & notifications
- Browse online, all, pending, and blocked friend views.
- Send and accept demo friend requests, then open a direct conversation.
- Unread counts and mention indicators across channels.
- Notification cards with quick reply, mute, and dismiss interactions.

### Desktop experience
- Custom frameless window layout with native window controls.
- Dark and light theme switching.
- A quick switcher for jumping between servers, channels, and DMs.
- Connection-state feedback and a development-only offline simulation.

### Voice-room interface
- A dedicated voice-room screen with participant and speaking indicators.
- UI controls for mute, deafen, camera, and screen-sharing options.

> **Prototype note:** Voice, camera, and screen-sharing controls currently demonstrate interface state only. They do not capture or transmit audio, video, or screen content.

## 🛠️ Tech stack

| Layer | Technology |
| --- | --- |
| Desktop runtime | [Tauri 2](https://v2.tauri.app/) |
| Frontend | [React 19](https://react.dev/) |
| Development & bundling | [Vite 8](https://vite.dev/) |
| Native layer | Rust |
| Icons | [Lucide React](https://lucide.dev/) |
| Emoji picker | [Emoji Mart](https://github.com/missive/emoji-mart) |
| Typography | Poppins via Fontsource |

## 🚀 Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) and npm.
- [Rust](https://www.rust-lang.org/tools/install) for running or building the desktop app.
- The platform-specific prerequisites required by [Tauri 2](https://v2.tauri.app/start/prerequisites/).

### 1. Clone the repository

```bash
git clone https://github.com/ThienIccy-cmd/Cozy-Chatter.git
cd Cozy-Chatter
```

### 2. Install dependencies

```bash
npm install
```

### 3. Run the frontend in your browser

```bash
npm run dev
```

Open the local URL printed by Vite. This project configures the development server to use **port 1420**.

### 4. Run the desktop application

```bash
npm run tauri dev
```

Tauri will start the Vite development server and open the desktop window.

## 📦 Build

Build the frontend assets:

```bash
npm run build
```

Build the desktop application bundle:

```bash
npm run tauri build
```

Preview the frontend production build locally:

```bash
npm run preview
```

## ⌨️ Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + K` / `Cmd + K` | Open the quick switcher |
| `↑` / `↓` | Move through quick-switcher results |
| `Enter` | Open the selected result or send a message |
| `Shift + Enter` | Add a new line in the message composer |
| `Ctrl + M` / `Cmd + M` | Toggle the microphone state |
| `Esc` | Close the quick switcher or cancel the current reply/edit mode |
| `Ctrl + Shift + O` | Toggle the simulated offline state in development |

## 🗂️ Project structure

```text
Cozy-Chatter/
├── public/                  # Static public assets
├── src/
│   ├── components/
│   │   ├── auth/             # Sign-in and registration interface
│   │   ├── chat/             # Channel messages, composer, reactions, stickers
│   │   ├── common/           # Shared UI components
│   │   ├── home/             # Friends and direct messages
│   │   ├── layout/           # Title bar, server rail, sidebars
│   │   ├── members/          # Workspace member list
│   │   ├── modals/           # Dialogs, invitations, quick switcher
│   │   ├── notifications/    # Notification stack
│   │   └── voice/            # Voice-room and sharing UI
│   ├── data/                 # Seed data and demo content
│   ├── hooks/                # Reusable state and interaction hooks
│   ├── overlays/             # Toasts, menus, dialogs, and overlays
│   ├── utils/                # Shared utilities
│   ├── App.jsx               # Main application workspace
│   ├── index.css             # Global styles
│   └── main.jsx              # React entry point
├── src-tauri/
│   ├── icons/                # Desktop application icons
│   ├── src/                  # Rust application entry points
│   ├── Cargo.toml            # Rust dependencies and build settings
│   └── tauri.conf.json       # Tauri application configuration
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js
```

## 🧪 Current implementation & limitations

Cozy Chatter is still in its prototype phase. The distinction between implemented UI interactions and production infrastructure is important:

| Area | Current implementation |
| --- | --- |
| Sign-in / registration | Form validation and a demo session profile stored in browser `localStorage`; no real account verification or backend authentication. |
| Servers, channels, friends, and messages | Seeded data and frontend state; changes are not synchronized between users or persisted in a database. |
| Incoming messages and notifications | Scripted demo events are used to showcase unread badges, mentions, and notifications. |
| Attachments | Previewed locally with browser object URLs; files are not uploaded to a storage service. |
| Connection status | Based on browser online/offline events, with a development simulation; it is not a check against a messaging server. |
| Voice, camera, and screen sharing | UI-only controls and simulated participant state; no WebRTC or media capture is connected. |
| Native Rust backend | Minimal Tauri application shell at this stage. |

**Please treat the current build as a UI/interaction prototype.** Do not use the demo sign-in flow or simulated communication controls as real authentication or messaging functionality.

## 🧭 Next milestones

- [ ] Connect sign-in and registration to a real authentication service.
- [ ] Add a database and persistent storage for users, workspaces, channels, and messages.
- [ ] Implement real-time messaging, presence, and cross-device synchronization.
- [ ] Add secure file uploads and attachment storage.
- [ ] Integrate real voice/video communication and screen sharing.
- [ ] Add automated tests and a desktop release workflow.

## 🤝 Contributing

Contributions, ideas, and constructive feedback are welcome.

1. Fork the repository.
2. Create a feature branch: `git switch -c feature/your-feature`.
3. Make your changes and verify the app with `npm run dev` or `npm run tauri dev`.
4. Open a pull request with a clear summary and relevant screenshots for UI changes.

For larger changes, consider opening an issue first so the direction can be discussed before implementation.

---

<div align="center">
  <p><strong>Made to make conversations feel a little more at home.</strong></p>
  <sub>Cozy Chatter · Desktop chat prototype</sub>
</div>
