import { Routes, Route } from 'react-router'
import Landing from "./pages/landing"
import Register from "./pages/register"
import Login from "./pages/login"
import Dashboard from "./pages/dashboard"
import Create from "./pages/create"
import Container from "./pages/container"
import Network from "./pages/network"
import Pod from "./pages/pod"
import New from "./pages/new"

function App() {
  return (
    <>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/container/create" element={<Create />} />
      <Route path="/container/:name" element={<Container />} />
      <Route path="/network/:name" element={<Network />} />
      <Route path="/pod/:name" element={<Pod />} />
      <Route path="/pod/:name/new" element={<New />} />
    </Routes>
    </>
  )
}

export default App
