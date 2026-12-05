
<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:7C3AED,50:4F46E5,100:06B6D4&height=220&section=header&text=AI%20CHATBOT&fontSize=65&fontColor=ffffff&fontAlignY=38&desc=Your%20Intelligent%20AI%20Conversation%20Partner&descAlignY=58&descSize=18" width="100%" alt="AI Chatbot banner"/>

<br/>

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=21&duration=2800&pause=900&color=8B5CF6&center=true&vCenter=true&width=650&lines=Chat+Smarter.+Think+Faster.;Powered+by+Google+Gemini+AI.;Your+AI+Assistant%2C+Always+Ready." alt="Typing animation"/>

<br/>

<p>
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js&logoColor=white" />
  <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/Express.js-API-000000?style=for-the-badge&logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/MongoDB-Database-47A248?style=for-the-badge&logo=mongodb&logoColor=white" />
  <img src="https://img.shields.io/badge/Gemini-AI-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white" />
</p>

<br/>

<a href="https://lumina-ai-chatbot-project.vercel.app">
  <img src="https://img.shields.io/badge/🚀_Live_Demo-Visit_App-7C3AED?style=for-the-badge" />
</a>
<a href="https://github.com/JADAVDHRUVIT21/AI-Chatbot">
  <img src="https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github" />
</a>

</div>

---

# ✨ AI Chatbot

**AI Chatbot** is a modern, full-stack artificial intelligence application that provides an interactive conversational experience powered by Google's Gemini AI.

Built with **Next.js, TypeScript, Node.js, Express.js, MongoDB, and Socket.IO**, this application combines an intuitive user interface with a scalable backend architecture.

Ask questions, explore ideas, get intelligent responses, and enjoy a modern AI-powered chat experience.

---

## 🌟 Features

<table>
<tr>
<td width="50%">

### 🤖 Gemini AI Integration
Generate intelligent and context-aware responses using Google's Gemini AI.

</td>
<td width="50%">

### 🔐 Secure Authentication
Create accounts and sign in securely using email and password authentication.

</td>
</tr>
<tr>
<td width="50%">

### 💬 Smart Conversations
Create and manage conversations with persistent chat history.

</td>
<td width="50%">

### ⚡ Real-Time Communication
Socket.IO integration for real-time conversation-related communication.

</td>
</tr>
<tr>
<td width="50%">

### 🗄️ Database Integration
MongoDB Atlas with Mongoose for reliable data persistence.

</td>
<td width="50%">

### 📱 Responsive Interface
Modern Next.js frontend designed for a smooth user experience across screen sizes.

</td>
</tr>
</table>

### Additional Capabilities

- JWT-based authentication.
- Password hashing using bcryptjs.
- Protected backend API routes.
- Conversation and message management.
- Feedback data model.
- Centralized API configuration.
- Environment-based deployment configuration.

---

## 🛠️ Tech Stack

### Frontend

<p>
<img src="https://skillicons.dev/icons?i=nextjs,react,typescript,tailwind,html,css" alt="Frontend technologies"/>
</p>

| Technology       | Purpose                 |
| ---------------- | ----------------------- |
| Next.js          | Frontend framework      |
| React            | Component-based UI      |
| TypeScript       | Type safety             |
| Axios            | API communication       |
| Socket.IO Client | Real-time communication |
| CSS              | Interface styling       |

### Backend

<p>
<img src="https://skillicons.dev/icons?i=nodejs,express,mongodb" alt="Backend technologies"/>
</p>

| Technology    | Purpose                 |
| ------------- | ----------------------- |
| Node.js       | JavaScript runtime      |
| Express.js    | Backend API framework   |
| MongoDB Atlas | Database                |
| Mongoose      | Database modeling       |
| Socket.IO     | Real-time communication |
| JWT           | Authentication          |
| bcryptjs      | Password hashing        |
| Google Gemini | AI response generation  |
| @google/genai | Gemini SDK              |

---

## 🏗️ Project Architecture

```text
AI-Chatbot/
│
├── backend/
│   │
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   │
│   │   ├── controllers/
│   │   │
│   │   ├── middleware/
│   │   │
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Conversation.js
│   │   │   ├── Message.js
│   │   │   └── Feedback.js
│   │   │
│   │   ├── routes/
│   │   │
│   │   ├── services/
│   │   │
│   │   ├── utils/
│   │   │
│   │   └── validators/
│   │
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── frontend/
│   │
│   ├── public/
│   │
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   └── lib/
│   │       ├── api.ts
│   │       └── socket.ts
│   │
│   ├── package.json
│   └── next.config.ts
│
├── .gitignore
└── README.md
```

---


---

## 🖥️ Application Screenshots

Explore the interface of **Lumina AI Chatbot**, from account authentication to intelligent AI conversations.

<div align="center">

### 🏠 Home / Welcome Screen

<a href="screenshots/01-home.png">
  <img src="screenshots/01-home.png" width="90%" alt="Lumina AI Chatbot home screen"/>
</a>

*Welcome screen of Lumina AI Chatbot.*

---

### 🔐 User Authentication

<table>
<tr>
<td width="50%" align="center">

**Login Screen**

<a href="screenshots/02-login.png">
  <img src="screenshots/02-login.png" width="100%" alt="Login screen"/>
</a>

</td>
<td width="50%" align="center">

**Registration Screen**

<a href="screenshots/03-register.png">
  <img src="screenshots/03-register.png" width="100%" alt="Registration screen"/>
</a>

</td>
</tr>
</table>

---

### 💬 AI Chat Interface

<a href="screenshots/04-chat-interface.png">
  <img src="screenshots/04-chat-interface.png" width="90%" alt="Main AI chat interface"/>
</a>

*Main conversational interface.*

---

### 🤖 AI-Generated Response

<a href="screenshots/05-ai-response.png">
  <img src="screenshots/05-ai-response.png" width="90%" alt="AI-generated response"/>
</a>

*An example of an AI-powered response generated using Gemini.*

---

### 📚 Conversation History

<a href="screenshots/06-conversation-history.png">
  <img src="screenshots/06-conversation-history.png" width="90%" alt="Conversation history"/>
</a>

*Saved conversations and chat history.*

</div>

---

## 🚀 Live Deployment

<div align="center">

| Service   | Platform      | Status           |
| --------- | ------------- | ---------------- |
| Frontend  | Vercel        | 🌐 Deployed       |
| Backend   | Render        | ⚙️ Deployed       |
| Database  | MongoDB Atlas | 🗄️ Cloud Database |
| AI Engine | Google Gemini | 🤖 Integrated     |

</div>

### 🌐 Application Links

**Frontend:**

https://lumina-ai-chatbot-project.vercel.app

**Backend API:**

https://ai-chatbot-140c.onrender.com

**Backend Health Check:**

https://ai-chatbot-140c.onrender.com/api/health

---

## ⚙️ Installation & Setup

Follow these instructions to run the application locally.

### 1. Prerequisites

Make sure you have installed:

- Node.js (LTS version recommended)
- npm
- Git
- MongoDB Atlas account or local MongoDB
- Google AI Studio API key

### 2. Clone the Repository

```bash
git clone https://github.com/JADAVDHRUVIT21/AI-Chatbot.git
```

Navigate into the project:

```bash
cd AI-Chatbot
```

---

### 3. Backend Setup

Navigate to the backend:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the `backend` directory.

Configure the following variables:

```env
PORT=5000
NODE_ENV=development

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=30d

GEMINI_API_KEY=your_gemini_api_key

CLIENT_URL=http://localhost:3000
```

**Important:** Replace all placeholder values with your actual credentials.

Start the backend development server:

```bash
npm run dev
```

Backend production command:

```bash
npm start
```

Backend URL:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

---

### 4. Frontend Setup

Open a new terminal and navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file inside the `frontend` directory:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
NEXT_PUBLIC_SOCKET_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open the application:

```text
http://localhost:3000
```

---

## 🔑 Environment Variables

### Backend Environment

| Variable         | Description               |
| ---------------- | ------------------------- |
| `PORT`           | Backend server port       |
| `NODE_ENV`       | Application environment   |
| `MONGODB_URI`    | MongoDB connection string |
| `JWT_SECRET`     | JWT signing secret        |
| `JWT_EXPIRES_IN` | JWT expiration            |
| `GEMINI_API_KEY` | Google Gemini API key     |
| `CLIENT_URL`     | Allowed frontend origin   |

### Frontend Environment

| Variable                 | Description           |
| ------------------------ | --------------------- |
| `NEXT_PUBLIC_API_URL`    | Backend API URL       |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO backend URL |

> ⚠️ Never expose your MongoDB connection string, JWT secret, or Gemini API key in frontend code or commit them to GitHub.

---

## ☁️ Deployment Guide

### Backend Deployment — Render

The backend is deployed as a Node.js Web Service.

| Setting        | Configuration               |
| -------------- | --------------------------- |
| Runtime        | Node                        |
| Repository     | `JADAVDHRUVIT21/AI-Chatbot` |
| Branch         | `main`                      |
| Root Directory | `backend`                   |
| Build Command  | `npm install`               |
| Start Command  | `npm start`                 |

Configure the environment variables in Render.

Example production settings:

```env
NODE_ENV=production
CLIENT_URL=https://your-vercel-domain.vercel.app
```

Add the remaining database, JWT, and Gemini environment variables through Render's Environment settings.

### Frontend Deployment — Vercel

The Next.js frontend is deployed through Vercel.

| Setting         | Configuration               |
| --------------- | --------------------------- |
| Framework       | Next.js                     |
| Repository      | `JADAVDHRUVIT21/AI-Chatbot` |
| Branch          | `main`                      |
| Root Directory  | `frontend`                  |
| Build Command   | `npm run build`             |
| Install Command | `npm install`               |

Configure these Vercel environment variables:

```env
NEXT_PUBLIC_API_URL=https://your-render-backend.onrender.com/api
NEXT_PUBLIC_SOCKET_URL=https://your-render-backend.onrender.com
```

After updating environment variables, redeploy the frontend.

### CORS Configuration

The backend must allow requests from the deployed Vercel frontend.

Set the `CLIENT_URL` environment variable to the exact production frontend origin:

```env
CLIENT_URL=https://your-vercel-domain.vercel.app
```

If you use multiple Vercel domains, configure the backend to allow each trusted origin. The backend's Express and Socket.IO CORS settings should be consistent.

---

## 🔌 API Endpoints

### Health Check

| Method | Endpoint      | Description          |
| ------ | ------------- | -------------------- |
| GET    | `/api/health` | Check backend status |

### Authentication

| Method | Endpoint             | Description                    |
| ------ | -------------------- | ------------------------------ |
| POST   | `/api/auth/register` | Register a new user            |
| POST   | `/api/auth/login`    | Authenticate a user            |
| GET    | `/api/auth/me`       | Get authenticated user details |

Authentication-protected routes require a valid JWT token.

> For the latest complete API route list, refer to the route files inside `backend/src/routes/`.

---

## 🧪 Production Build

### Build Backend

```bash
cd backend
npm install
npm start
```

### Build Frontend

```bash
cd frontend
npm install
npm run build
```

Start the production frontend locally:

```bash
npm start
```

---

## 🔒 Security

- Passwords are hashed using bcryptjs.
- JWT tokens are used for authenticated requests.
- Backend routes can enforce authentication middleware.
- Environment variables keep private credentials outside source code.
- MongoDB Atlas provides cloud database hosting.
- CORS should allow only trusted frontend origins.
- Gemini API credentials must remain on the backend.

---

## 🗺️ Future Improvements

- [ ] Automated frontend and backend testing.
- [ ] Improved API documentation.
- [ ] Conversation search and organization.
- [ ] Better error monitoring and logging.
- [ ] AI usage tracking and rate limits.
- [ ] Additional accessibility improvements.
- [ ] More responsive interface enhancements.

---

## 🤝 Contributing

Contributions, ideas, and suggestions are welcome!

1. Fork this repository.
2. Create a new branch.
3. Make your changes.
4. Test your implementation.
5. Commit your changes.
6. Open a pull request.

---

## 👨‍💻 Author

<div align="center">

### Dhruvit Jadav

**Full-Stack Developer | AI Enthusiast**

<a href="https://github.com/JADAVDHRUVIT21">
  <img src="https://img.shields.io/badge/GitHub-JADAVDHRUVIT21-181717?style=for-the-badge&logo=github" />
</a>

</div>

---

## 📄 License

No license has currently been specified for this repository. Add a `LICENSE` file if you want to define permissions for using, modifying, and distributing this project.

---

<div align="center">

<img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=18&duration=3000&pause=1000&color=06B6D4&center=true&vCenter=true&width=550&lines=Thanks+for+visiting!;Built+with+%E2%9D%A4%EF%B8%8F+and+AI.;Keep+building.+Keep+innovating." alt="Footer typing animation"/>

<br/>

**⭐ If you like this project, consider giving it a star!**

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:7C3AED,50:4F46E5,100:06B6D4&height=120&section=footer" width="100%" alt="Gradient footer"/>

</div>