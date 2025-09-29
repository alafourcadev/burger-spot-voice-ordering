# Burger Spot - Voice-Enabled Restaurant Ordering System

## Overview
A modern, voice-enabled restaurant ordering application built with React and OpenAI's Realtime API. The application provides a seamless ordering experience through natural language voice commands, eliminating the need for traditional UI interactions.

## Features

### 🎤 Voice-First Ordering
- Natural language processing for order placement
- Real-time speech recognition and synthesis
- Automatic cart updates based on voice commands
- Voice-guided checkout process

### 🍔 Menu Management
- Dynamic menu display with categories
- Real-time price calculations
- Automatic quantity management

### 📦 Order Processing
- Voice-activated checkout ("Say 'checkout' to proceed")
- Voice-enabled form filling for delivery details
- Order confirmation with simulated email notification

## Tech Stack

### Frontend
- **React 18.2** - UI framework
- **Framer Motion** - Animations
- **React Hot Toast** - Notifications
- **Zustand** - State management

### Backend
- **Node.js** - Server runtime
- **Express 5.1** - Web framework
- **WebSocket** - Real-time communication
- **OpenAI Realtime API** - Voice processing

## Prerequisites
- Node.js 18+
- npm or yarn
- OpenAI API key with Realtime API access

## Installation

1. Clone the repository
```bash
git clone <repository-url>
cd burger-spot-app
```

2. Install dependencies
```bash
npm install
```

3. Configure environment variables
Create a `.env` file in the root directory:
```env
VITE_OPENAI_API_KEY=your-openai-api-key
```

## Running the Application

### Development Mode
Start both frontend and backend concurrently:
```bash
npm start
```

Or run separately:
```bash
# Frontend (Vite dev server on port 3000)
npm run dev

# Backend (WebSocket server on port 3001)
npm run server
```

### Production Build
```bash
npm run build
npm run preview
```

## Usage

### Voice Commands

1. **Adding Items**
   - "I want a burger"
   - "Give me two fries"
   - "Add a combo to my order"

2. **Checkout**
   - "Checkout"
   - "I want to pay"
   - "Complete my order"

3. **In Checkout Page**
   - Click microphone icons to dictate:
     - Name
     - Delivery address
     - Email
     - Phone (optional)

## Project Structure

```
burger-spot-app/
├── src/
│   ├── App.jsx              # Main application component
│   ├── CheckoutPage.jsx     # Voice-enabled checkout
│   ├── menuData.js          # Menu items configuration
│   └── services/
│       └── realtimeWebSocket.js  # OpenAI Realtime API integration
├── server.js                 # WebSocket proxy server
├── vite.config.js           # Vite configuration
└── package.json             # Project dependencies
```

## API Integration

The application uses OpenAI's Realtime API for:
- Speech-to-text conversion
- Natural language understanding
- Text-to-speech responses

WebSocket connection is proxied through the Express server to handle authentication and CORS.

## Key Components

### App.jsx
Main component managing:
- Cart state
- Voice service initialization
- Order management
- UI rendering

### CheckoutPage.jsx
Handles:
- Voice-enabled form inputs
- Delivery information collection
- Order confirmation

### realtimeWebSocket.js
Service managing:
- WebSocket connection to OpenAI
- Audio streaming
- Message processing
- Event handling

## Performance Optimizations
- Lazy loading of components
- WebSocket connection pooling
- Efficient state management with Zustand
- Optimized audio buffer handling

## Browser Compatibility
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

Requires microphone permissions for voice features.

## License
MIT

## Author
Alejandro Lafourcade