import './pages.css'
import { ApiError, getCurrentUser, logout, type UserResponse } from '../api/users'
import { getContainers, CONTAINER_NAME_PATTERN } from '../api/containers'
import { type ContainerResponse } from '../api/containers'
import { createNetwork, getNetworks, type NetworkResponse } from '../api/networks'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
const IP_ADDRESS = import.meta.env.VITE_IP_ADDRESS

function Dashboard() {
    const [user, setUser] = useState<UserResponse | null>(null);
    const [containers, setContainers] = useState<ContainerResponse[]>([])
    const [networks, setNetworks] = useState<NetworkResponse[]>([])
    const [loading, setLoading] = useState(false)
    const [networkName, setNetworkName] = useState("")
    const [networkError, setNetworkError] = useState("")
    const [creatingNetwork, setCreatingNetwork] = useState(false)
    const networkDialog = useRef<HTMLDialogElement>(null)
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
        getNetworks()
        .then(setNetworks)
        setLoading(false)
    }, [])

    function openNetworkDialog() {
        setNetworkName("")
        setNetworkError("")
        networkDialog.current?.showModal()
    }

    async function handleCreateNetwork(e: React.SubmitEvent<HTMLFormElement>) : Promise<void> {
        e.preventDefault()
        setCreatingNetwork(true)
        try {
            const created = await createNetwork({ name: networkName })
            setNetworks(prev => [...prev, created])
            networkDialog.current?.close()
        }
        catch(err) {
            setNetworkError(err instanceof ApiError ? err.message : "Something went wrong")
        }
        finally {
            setCreatingNetwork(false)
        }
    }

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
            {loading && <p>Loading...</p>}
            <h2>Containers</h2>
            <table className="containers-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Status</th>
                        <th>Link</th>
                    </tr>
                </thead>
                <tbody>
                    {containers.map((container) => (
                        <tr key={container.id}>
                            <td>
                                <button
                                className="container-button"
                                type="button"
                                onClick={() => navigate(`/container/${encodeURIComponent(container.id)}`)}>
                                    {container.attributes["Name"]}
                                </button>
                            </td>
                            <td>{container.attributes["State"]["Status"]}</td>
                            <td>{(() => {
                                const running = container.attributes["State"]["Running"] === true;
                                const ports = container.attributes["HostConfig"]["PortBindings"];
                                const firstKey = Object.keys(ports ?? {})[0];
                                const port = firstKey ? ports[firstKey][0]["HostPort"] : "";
                                if (!running || port === "") return "";
                                const url = `http://${IP_ADDRESS}:${port}`;
                                return <a href={url} target="_blank" rel="noreferrer">URL</a>;
                            })()}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button className="create-container-button" type="button" onClick={() => navigate("/container/create")}>+ New</button>
            <h2>Networks</h2>
            <table className="containers-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Gateway</th>
                        <th>Subnet</th>
                    </tr>
                </thead>
                <tbody>
                    {networks.map((network) => (
                        <tr key={network.id}>
                            <td>
                                <button
                                className="container-button"
                                type="button"
                                onClick={() => navigate(`/network/${encodeURIComponent(network.id)}`)}>
                                    {network.attributes["name"]}
                                </button>
                            </td>
                            <td>{network.attributes["subnets"]?.[0]?.["gateway"]}</td>
                            <td>{network.attributes["subnets"]?.[0]?.["subnet"]}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button className="create-container-button" type="button" onClick={openNetworkDialog}>+ New</button>
            <dialog className="network-dialog" ref={networkDialog}>
                <form className="create-container-form" onSubmit={handleCreateNetwork}>
                    <h2>New Network</h2>
                    <div className="form-field">
                        <label>
                            Name
                            <input
                                type="text"
                                value={networkName}
                                onChange={(e) => setNetworkName(e.target.value)}
                                disabled={creatingNetwork}
                                pattern={CONTAINER_NAME_PATTERN.source}
                                required
                            />
                        </label>
                    </div>
                    <div className="create-container-buttons">
                        <button type="button" disabled={creatingNetwork} onClick={() => networkDialog.current?.close()}>Cancel</button>
                        <button type="submit" disabled={creatingNetwork}>Create</button>
                    </div>
                    {networkError && <p className="error">{networkError}</p>}
                </form>
            </dialog>
        </main>
    )
}

export default Dashboard