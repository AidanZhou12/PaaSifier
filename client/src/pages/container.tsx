import './pages.css'
import { useParams, useNavigate } from 'react-router'
import { type UserResponse, logout, getCurrentUser } from '../api/users';
import { type ContainerResponse, formatStatus, getContainer, startContainer, stopContainer, deleteContainer, getContainerLogs } from '../api/containers';
import { useState, useEffect } from 'react'
import { useTrail } from '../useTrail'
const IP_ADDRESS = import.meta.env.VITE_IP_ADDRESS

type Tab = "overview" | "logs";

function Container() {
    const { name = "" } = useParams();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [container, setContainer] = useState<ContainerResponse | null>(null);
    const [running, setRunning] = useState(false)
    const [port, setPort] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const [activeTab, setActiveTab] = useState<Tab>("overview")
    const [logs, setLogs] = useState<string[]>([])
    const [lastFetched, setLastFetched] = useState<number | null>(null)
    const [logsLoading, setLogsLoading] = useState(false)
    const [logsError, setLogsError] = useState("")
    const navigate = useNavigate();
    const { trail, goBackTo } = useTrail({ label: name, path: `/container/${encodeURIComponent(name)}` });

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch(() => {
                navigate('/login', { replace: true });
            });
    }, [navigate]);

    function applyContainer(c: ContainerResponse) {
        setContainer(c);
        setRunning(c["State"]["Running"] === true);
        const ports = c["HostConfig"]["PortBindings"];
        const firstKey = Object.keys(ports ?? {})[0];
        setPort(ports?.[firstKey]?.[0]?.["HostPort"] ?? "");
    }

    useEffect(() => {
        if (!name) return;
        setLoading(true);
        getContainer(name)
            .then(applyContainer)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [name]);

    useEffect(() => {
        if (activeTab === "logs" && lastFetched === null) {
            fetchLogs();
        }
    }, [activeTab]);

    async function fetchLogs() {
        setLogsLoading(true);
        setLogsError("");
        try {
            if (lastFetched === null) {
                const lines = await getContainerLogs(name);
                setLogs(lines);
                setLastFetched(Math.floor(Date.now() / 1000));
            } else {
                const lines = await getContainerLogs(name, lastFetched);
                setLogs(prev => [...prev, ...lines]);
                setLastFetched(Math.floor(Date.now() / 1000));
            }
        } catch (e: any) {
            setLogsError(e.message);
        } finally {
            setLogsLoading(false);
        }
    }

    async function handleStart() {
        setLoading(true);
        setError("");
        try {
            const updated = await startContainer(name);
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
            const updated = await stopContainer(name);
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
            await deleteContainer(name);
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
                <p>{error || "This container does not exist."}</p>
            </main>
        );
    }

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                {trail.map((c, i) => (
                    <button key={c.path} className="navbar-path" onClick={() => goBackTo(i)}>{c.label}</button>
                ))}
                <button className="navbar-path" onClick={() => navigate(`/container/${encodeURIComponent(name)}`)}>{container["Name"]}</button>
                <button className="action-button" onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <div className="container-header">
                <h1>{container["Name"]}</h1>
                <div className="container-buttons">
                    {activeTab === "overview" && (<>
                        <button type="button" disabled={loading || running} onClick={() => handleStart()}>Start</button>
                        <button type="button" disabled={loading || !running} onClick={() => handleStop()}>Stop</button>
                        <button type="button" className="delete-button" disabled={loading} onClick={() => handleDelete()}>Delete</button>
                    </>)}
                    {activeTab === "logs" && (
                        <button type="button" className="refresh-button" disabled={logsLoading} onClick={() => fetchLogs()}>Refresh</button>
                    )}
                </div>
            </div>
            {loading && <p>Loading...</p>}
            {error && <p>{error}</p>}
            <div className="container-body">
                <nav className="container-sidebar">
                    <button className={`sidebar-tab${activeTab === "overview" ? " active" : ""}`} onClick={() => setActiveTab("overview")}>Overview</button>
                    <button className={`sidebar-tab${activeTab === "logs" ? " active" : ""}`} onClick={() => setActiveTab("logs")}>Logs</button>
                </nav>
                <div className="container-tab-content">
                    {activeTab === "overview" && (
                        <table className="container-info-table">
                            <tbody>
                                <tr>
                                    <th>Status</th>
                                    <td>{formatStatus(container["State"]["Status"], container["State"]["Health"]?.["Status"])}</td>
                                </tr>
                                <tr>
                                    <th>Image</th>
                                    <td>{container["ImageName"]}</td>
                                </tr>
                                <tr>
                                    <th>Link</th>
                                    <td>{((port === "") || (!running)) ? "" : <a href={`http://${IP_ADDRESS}:${port}`} target="_blank" rel="noreferrer">{`http://${IP_ADDRESS}:${port}`}</a>}</td>
                                </tr>
                            </tbody>
                        </table>
                    )}
                    {activeTab === "logs" && (
                        <div className="log-panel">
                            {logsError && <p>{logsError}</p>}
                            {logsLoading && <p>Loading...</p>}
                            {!logsLoading && logs.length === 0 && <p>No logs yet.</p>}
                            {logs.map((line, i) => (
                                <div key={i}>{line}</div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </main>
    )
}

export default Container