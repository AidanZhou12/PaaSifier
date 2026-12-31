import './pages.css'
import { useParams, useNavigate } from 'react-router'
import { type UserResponse, logout, getCurrentUser } from '../api/users';
import { type PodResponse, getPod, startPod, stopPod, deletePod } from '../api/pods';
import { useState, useEffect } from 'react'
import { useTrail } from '../useTrail'
const IP_ADDRESS = import.meta.env.VITE_IP_ADDRESS

function Pod() {
    const { name = "" } = useParams();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [pod, setPod] = useState<PodResponse | null>(null);
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const navigate = useNavigate();
    const { trail, goTo, goBackTo } = useTrail({ label: name, path: `/pod/${encodeURIComponent(name)}` });

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch(() => {
                navigate('/login', { replace: true });
            });
    }, [navigate]);

    useEffect(() => {
        if (!name) return;
        setLoading(true);
        getPod(name)
            .then(setPod)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [name]);

    async function handleStart() {
        setLoading(true);
        setError("");
        try {
            setPod(await startPod(name));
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
            setPod(await stopPod(name));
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
            await deletePod(name);
            navigate('/dashboard');
        } catch (e: any) {
            setError(e.message);
            setLoading(false);
        }
    }

    if (!user || (!pod && !error && loading)) {
        return null;
    }

    if (!pod) {
        return (
            <main>
                <nav className="navbar">
                    <span>{user.username}</span>
                    <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                    <button className="action-button" onClick={async () => { await logout(); navigate('/login'); }}>Log out</button>
                </nav>
                <p>{error || "This pod does not exist."}</p>
            </main>
        );
    }

    const running = pod["State"] === "Running";
    const ports = pod["InfraConfig"]["PortBindings"];
    const firstKey = Object.keys(ports ?? {})[0];
    const port = ports?.[firstKey]?.[0]?.["HostPort"] ?? "";

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                {trail.map((c, i) => (
                    <button key={c.path} className="navbar-path" onClick={() => goBackTo(i)}>{c.label}</button>
                ))}
                <button className="navbar-path" onClick={() => navigate(`/pod/${encodeURIComponent(name)}`)}>{pod["Name"]}</button>
                <button className="action-button" onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <div className="container-header">
                <h1>{pod["Name"]}</h1>
                <div className="container-buttons">
                    <button type="button" disabled={loading || running} onClick={() => handleStart()}>Start</button>
                    <button type="button" disabled={loading || !running} onClick={() => handleStop()}>Stop</button>
                    <button type="button" className="delete-button" disabled={loading} onClick={() => handleDelete()}>Delete</button>
                </div>
            </div>
            {loading && <p>Loading...</p>}
            {error && <p>{error}</p>}
            <div className="container-body">
                <div className="container-tab-content">
                    <table className="container-info-table">
                        <tbody>
                            <tr>
                                <th>Status</th>
                                <td>{pod["State"]}</td>
                            </tr>
                            <tr>
                                <th>Link</th>
                                <td>{((port === "") || (!running)) ? "" : <a href={`http://${IP_ADDRESS}:${port}`} target="_blank" rel="noreferrer">{`http://${IP_ADDRESS}:${port}`}</a>}</td>
                            </tr>
                        </tbody>
                    </table>
                    <h2>Containers</h2>
                    <table className="containers-table network-containers-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pod["Containers"].filter((container) => container["Id"] !== pod["InfraContainerID"]).map((container) => (
                                <tr key={container["Id"]}>
                                    <td>
                                        <button
                                        className="container-button"
                                        type="button"
                                        onClick={() => goTo({ label: container["Name"], path: `/container/${encodeURIComponent(container["Name"])}` })}>
                                            {container["Name"]}
                                        </button>
                                    </td>
                                    <td>{container["State"]}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <button className="create-container-button" type="button" onClick={() => navigate(`/pod/${encodeURIComponent(name)}/new`, { state: { trail } })}>+ New</button>
                </div>
            </div>
        </main>
    )
}

export default Pod
