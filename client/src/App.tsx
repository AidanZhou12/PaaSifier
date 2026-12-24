import { Routes, Route } from 'react-router'
import Landing from "./pages/landing"
import Register from "./pages/register"
import Login from "./pages/login"
import Dashboard from "./pages/dashboard"
import Create from "./pages/create"
import Container from "./pages/container"
import Network from "./pages/network"

function App() {
  return (
    <>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/container/create" element={<Create />} />
      <Route path="/container/:id" element={<Container />} />
      <Route path="/network/:id" element={<Network />} />
    </Routes>
    </>
  )
}

export default App
