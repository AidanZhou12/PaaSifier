import './pages.css'
import { useParams, useNavigate } from 'react-router'
import { type UserResponse, logout, getCurrentUser } from '../api/users';
import { type NetworkResponse, getNetwork, deleteNetwork, disconnectContainer, disconnectPod } from '../api/networks';
import { useState, useEffect } from 'react'
import { useTrail } from '../useTrail'

function Network() {
    const { name = "" } = useParams();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [network, setNetwork] = useState<NetworkResponse | null>(null);
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const navigate = useNavigate();
    const { trail, goTo, goBackTo } = useTrail({ label: name, path: `/network/${encodeURIComponent(name)}` });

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
        getNetwork(name)
            .then(setNetwork)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [name]);

    async function handleDelete() {
        setLoading(true);
        setError("");
        try {
            await deleteNetwork(name);
            navigate('/dashboard');
        } catch (e: any) {
            setError(e.message);
            setLoading(false);
        }
    }

    async function handleRemove(containerName: string) {
        setLoading(true);
        setError("");
        try {
            await disconnectContainer(name, containerName);
            setNetwork(n => n && { ...n, containers: n.containers.filter(c => c["Name"] !== containerName) });
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    async function handleRemovePod(podName: string) {
        setLoading(true);
        setError("");
        try {
            await disconnectPod(name, podName);
            setNetwork(n => n && { ...n, pods: n.pods.filter(p => p["Name"] !== podName) });
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }

    if (!user || (!network && !error && loading)) {
        return null;
    }

    if (!network) {
        return (
            <main>
                <nav className="navbar">
                    <span>{user.username}</span>
                    <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                    <button className="action-button" onClick={async () => { await logout(); navigate('/login'); }}>Log out</button>
                </nav>
                <p>{error || "This network does not exist."}</p>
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
                <button className="navbar-path" onClick={() => navigate(`/network/${encodeURIComponent(name)}`)}>{network.attributes["name"]}</button>
                <button className="action-button" onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <div className="container-header">
                <h1>{network.attributes["name"]}</h1>
                <div className="container-buttons">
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
                                <th>Subnet</th>
                                <td>{network.attributes["subnets"]?.[0]?.["subnet"]}</td>
                            </tr>
                            <tr>
                                <th>Gateway</th>
                                <td>{network.attributes["subnets"]?.[0]?.["gateway"]}</td>
                            </tr>
                        </tbody>
                    </table>
                    <h2>Pods</h2>
                    <table className="containers-table network-containers-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {network.pods.map((pod) => (
                                <tr key={pod["Id"]}>
                                    <td>
                                        <button
                                        className="container-button"
                                        type="button"
                                        onClick={() => goTo({ label: pod["Name"], path: `/pod/${encodeURIComponent(pod["Name"])}` })}>
                                            {pod["Name"]}
                                        </button>
                                    </td>
                                    <td>{pod["State"]}</td>
                                    <td>
                                        <button type="button" disabled={loading} onClick={() => handleRemovePod(pod["Name"])}>Remove</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <h2>Containers</h2>
                    <table className="containers-table network-containers-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Status</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {network.containers.map((container) => (
                                <tr key={container["Id"]}>
                                    <td>
                                        <button
                                        className="container-button"
                                        type="button"
                                        onClick={() => goTo({ label: container["Name"], path: `/container/${encodeURIComponent(container["Name"])}` })}>
                                            {container["Name"]}
                                        </button>
                                    </td>
                                    <td>{container["State"]["Status"]}</td>
                                    <td>
                                        <button type="button" disabled={loading} onClick={() => handleRemove(container["Name"])}>Remove</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </main>
    )
}

export default Network
