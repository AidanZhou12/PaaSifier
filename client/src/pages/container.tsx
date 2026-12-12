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
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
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
        setLoading(true);
        getContainer(Number(id))
            .then((c) => {
                setContainer(c);
                setRunning(c.attributes["State"]["Running"] === true);
            })
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [id]);

    async function handleStart() {
        setLoading(true);
        setError("");
        try {
            const updated = await startContainer(Number(id));
            setContainer(updated);
            setRunning(updated.attributes["State"]["Running"] === true);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleStop() {
        setLoading(true);
        setError("");
        try {
            const updated = await stopContainer(Number(id));
            setContainer(updated);
            setRunning(updated.attributes["State"]["Running"] === true);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete() {
        setLoading(true);
        setError("");
        try {
            await deleteContainer(Number(id));
            navigate('/dashboard');
        } catch (e: any) {
            setError(e.message);
            setLoading(false);
        }
    }

    if (!user || !container) {
        return null;
    }

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                <button className="navbar-path" onClick={() => navigate(`/container/${id}`)}>{container.attributes["Name"]}</button>
                <button className="action-button" onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <div className="container-header">
                <h1>{container.attributes["Name"]}</h1>
                <div className="container-buttons">
                    <button type="button" disabled={loading || running} onClick={() => handleStart()}>Start</button>
                    <button type="button" disabled={loading || !running} onClick={() => handleStop()}>Stop</button>
                    <button type="button" disabled={loading} onClick={() => handleDelete()}>Delete</button>
                </div>
            </div>
            {loading && <p>Loading...</p>}
            {error && <p>{error}</p>}
            <table className="container-info-table">
                <thead>
                    <tr>
                        <th>Status</th>
                        <th>Image</th>
                        <th>Link</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>
                            {container.attributes["State"]["Status"]}
                        </td>
                        <td>
                            {container.attributes["ImageName"]}
                        </td>
                        <td>
                            empty for now
                        </td>
                    </tr>
                </tbody>
            </table>
        </main>
    )
}

export default Container