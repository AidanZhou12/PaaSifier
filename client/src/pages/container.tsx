import './pages.css'
import { useParams, useNavigate } from 'react-router'
import { type UserResponse, logout, getCurrentUser } from '../api/users';
import { type ContainerResponse, getContainer, startContainer, stopContainer, deleteContainer } from '../api/containers';
import { useState, useEffect } from 'react'
const IP_ADDRESS = import.meta.env.VITE_IP_ADDRESS

function Container() {
    const { id } = useParams();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [container, setContainer] = useState<ContainerResponse | null>(null);
    const [running, setRunning] = useState(false)
    const [port, setPort] = useState("")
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

    function applyContainer(c: ContainerResponse) {
        setContainer(c);
        setRunning(c.attributes["State"]["Running"] === true);
        const ports = c.attributes["HostConfig"]["PortBindings"];
        const firstKey = Object.keys(ports ?? {})[0];
        setPort(firstKey ? ports[firstKey][0]["HostPort"] : "");
    }

    useEffect(() => {
        if (!id) return;
        setLoading(true);
        getContainer(Number(id))
            .then(applyContainer)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [id]);

    async function handleStart() {
        setLoading(true);
        setError("");
        try {
            const updated = await startContainer(Number(id));
            applyContainer(updated);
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
            applyContainer(updated);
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

    if (!user || (!container && !error && loading)) {
        return null;
    }

    if (!container) {
        return (
            <main>
                <nav className="navbar">
                    <span>{user!.username}</span>
                    <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                    <button className="action-button" onClick={async () => { await logout(); navigate('/login'); }}>Log out</button>
                </nav>
                <div className="container-header">
                    <p>This container no longer exists on the Podman service. Would you like to delete it?</p>
                    <div className="container-buttons">
                        <button type="button" disabled={loading} onClick={() => handleDelete()}>Delete</button>
                    </div>
                </div>
                {error && <p>{error}</p>}
            </main>
        );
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
            <div className="container-info-wrapper">
            <table className="container-info-table">
                <tbody>
                    <tr>
                        <th>Status</th>
                        <td>{container.attributes["State"]["Status"]}</td>
                    </tr>
                    <tr>
                        <th>Image</th>
                        <td>{container.attributes["ImageName"]}</td>
                    </tr>
                    <tr>
                        <th>Link</th>
                        <td>{((port === "") || (!running)) ? "" : <a href={`http://${IP_ADDRESS}:${port}`} target="_blank" rel="noreferrer">{`http://${IP_ADDRESS}:${port}`}</a>}</td>
                    </tr>
                </tbody>
            </table>
            </div>
        </main>
    )
}

export default Container