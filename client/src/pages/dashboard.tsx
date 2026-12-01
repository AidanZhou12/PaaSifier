import './pages.css'
import { getCurrentUser, logout, type UserResponse } from '../api/users'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

function Dashboard() {
    const [user, setUser] = useState<UserResponse | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch(() => {
                navigate('/login', { replace: true });
            });
    }, [navigate]);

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