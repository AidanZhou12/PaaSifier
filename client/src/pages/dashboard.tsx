import './pages.css'
import { getCurrentUser, logout, type UserResponse } from '../api/users'
import { getContainers, startContainer, deleteContainer, stopContainer, createContainer } from '../api/containers'
import { validateContainerName, CONTAINER_NAME_ERROR, CONTAINER_NAME_PATTERN } from '../api/containers'
import { type ContainerResponse } from '../api/containers'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

function Dashboard() {
    const [user, setUser] = useState<UserResponse | null>(null);
    const [containers, setContainers] = useState<ContainerResponse[] | null>(null)
    const [loading, setLoading] = useState(false)
    const navigate = useNavigate();

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch(() => {
                navigate('/login', { replace: true });
            });
    }, [navigate]);

    useEffect(() => {
        setLoading(true)
        getContainers()
        .then(setContainers)
        setLoading(false)
    }, [containers])

    if (!user) {
        return null;
    }

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                <button className="action-button" onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <h1>Dashboard</h1>
        </main>
    )
}

export default Dashboard