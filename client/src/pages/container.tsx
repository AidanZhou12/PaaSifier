import './pages.css'
import { useParams, useNavigate } from 'react-router'
import { type UserResponse, logout, getCurrentUser } from '../api/users';
import { type ContainerResponse, getContainer, startContainer, stopContainer, deleteContainer } from '../api/containers';
import { useState, useEffect } from 'react'

function Container() {
    const { id } = useParams();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [container, setContainer] = useState<ContainerResponse | null>(null);
    const [running, setRunning] = useState(false)
    const navigate = useNavigate();

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch(() => {
                navigate('/login', { replace: true });
            });
    }, [navigate]);

    useEffect(() => {
        if (!id) return;
        getContainer(Number(id)).then((c) => {
            setContainer(c);
            setRunning(c.attributes["State"]["Running"] === "True");
        });
    }, [id]);

    async function handleStart() {
        const updated = await startContainer(Number(id));
        setContainer(updated);
        setRunning(updated.attributes["State"]["Running"] === "True");
    }

    async function handleStop() {
        const updated = await stopContainer(Number(id));
        setContainer(updated);
        setRunning(updated.attributes["State"]["Running"] === "True");
    }

    async function handleDelete() {
        await deleteContainer(Number(id));
        navigate('/dashboard');
    }

    if (!user || !container) {
        return null;
    }

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                <button className="navbar-path" onClick={() => navigate(`/containers/${id}`)}>{container.attributes["Name"]}</button>
                <button className="action-button" onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <h1>{container.attributes["Name"]}</h1>
        </main>
    )
}

export default Container