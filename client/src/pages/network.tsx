import './pages.css'
import { useParams, useNavigate } from 'react-router'
import { type UserResponse, logout, getCurrentUser } from '../api/users';
import { type NetworkResponse, getNetwork, deleteNetwork, disconnectContainer } from '../api/networks';
import { useState, useEffect } from 'react'

function Network() {
    const { id } = useParams();
    const [user, setUser] = useState<UserResponse | null>(null);
    const [network, setNetwork] = useState<NetworkResponse | null>(null);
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
        getNetwork(Number(id))
            .then(setNetwork)
            .catch((e) => setError(e.message))
            .finally(() => setLoading(false));
    }, [id]);

    async function handleDelete() {
        setLoading(true);
        setError("");
        try {
            await deleteNetwork(Number(id));
            navigate('/dashboard');
        } catch (e: any) {
            setError(e.message);
            setLoading(false);
        }
    }

    async function handleRemove(containerId: number) {
        setLoading(true);
        setError("");
        try {
            await disconnectContainer(Number(id), containerId);
            setNetwork(n => n && { ...n, containers: n.containers.filter(c => c.id !== containerId) });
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
                {error && <p>{error}</p>}
                <p>This network no longer exists on the Podman service. Would you like to delete it?</p>
                <div className="container-header">
                    <div className="container-buttons">
                        <button type="button" disabled={loading} onClick={() => handleDelete()}>Delete</button>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                <button className="navbar-path" onClick={() => navigate(`/network/${id}`)}>{network.attributes["name"]}</button>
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
                                <tr key={container.id}>
                                    <td>{container.attributes["Name"]}</td>
                                    <td>{container.attributes["State"]["Status"]}</td>
                                    <td>
                                        <button type="button" disabled={loading} onClick={() => handleRemove(container.id)}>Remove</button>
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
