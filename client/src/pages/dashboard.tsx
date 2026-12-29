import './pages.css'
import { ApiError, getCurrentUser, logout, type UserResponse } from '../api/users'
import { getContainers, CONTAINER_NAME_PATTERN } from '../api/containers'
import { type ContainerResponse } from '../api/containers'
import { createNetwork, getNetworks, type NetworkAttributes } from '../api/networks'
import { createVolume, deleteVolume, getVolumes, type VolumeAttributes } from '../api/volumes'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
const IP_ADDRESS = import.meta.env.VITE_IP_ADDRESS

function Dashboard() {
    const [user, setUser] = useState<UserResponse | null>(null);
    const [containers, setContainers] = useState<ContainerResponse[]>([])
    const [networks, setNetworks] = useState<NetworkAttributes[]>([])
    const [volumes, setVolumes] = useState<VolumeAttributes[]>([])
    const [volumeError, setVolumeError] = useState("")
    const [volumeName, setVolumeName] = useState("")
    const [createVolumeError, setCreateVolumeError] = useState("")
    const [creatingVolume, setCreatingVolume] = useState(false)
    const volumeDialog = useRef<HTMLDialogElement>(null)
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
        getVolumes()
        .then(setVolumes)
        setLoading(false)
    }, [])

    async function handleDeleteVolume(name: string): Promise<void> {
        setVolumeError("")
        try {
            await deleteVolume(name)
            setVolumes(prev => prev.filter(volume => volume["Name"] !== name))
        }
        catch(err) {
            setVolumeError(err instanceof ApiError ? err.message : "Something went wrong")
        }
    }

    function openVolumeDialog() {
        setVolumeName("")
        setCreateVolumeError("")
        volumeDialog.current?.showModal()
    }

    async function handleCreateVolume(e: React.SubmitEvent<HTMLFormElement>) : Promise<void> {
        e.preventDefault()
        setCreatingVolume(true)
        try {
            const created = await createVolume({ name: volumeName })
            setVolumes(prev => [...prev, created])
            volumeDialog.current?.close()
        }
        catch(err) {
            setCreateVolumeError(err instanceof ApiError ? err.message : "Something went wrong")
        }
        finally {
            setCreatingVolume(false)
        }
    }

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
            setNetworks(prev => [...prev, created.attributes])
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
            <h2>Standalone Containers</h2>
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
                        <tr key={container["Id"]}>
                            <td>
                                <button
                                className="container-button"
                                type="button"
                                onClick={() => navigate(`/container/${encodeURIComponent(container["Name"])}`)}>
                                    {container["Name"]}
                                </button>
                            </td>
                            <td>{container["State"]["Status"]}</td>
                            <td>{(() => {
                                const running = container["State"]["Running"] === true;
                                const ports = container["HostConfig"]["PortBindings"];
                                const firstKey = Object.keys(ports ?? {})[0];
                                const port = ports?.[firstKey]?.[0]?.["HostPort"] ?? "";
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
                        <tr key={network["name"]}>
                            <td>
                                <button
                                className="container-button"
                                type="button"
                                onClick={() => navigate(`/network/${encodeURIComponent(network["name"])}`)}>
                                    {network["name"]}
                                </button>
                            </td>
                            <td>{network["subnets"]?.[0]?.["gateway"]}</td>
                            <td>{network["subnets"]?.[0]?.["subnet"]}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <button className="create-container-button" type="button" onClick={openNetworkDialog}>+ New</button>
            <h2>Volumes</h2>
            <ul className="volume-list">
                {volumes.map((volume) => (
                    <li className="volume-row" key={volume["Name"]}>
                        <span>{volume["Name"]}</span>
                        <button className="volume-delete-button" type="button" onClick={() => handleDeleteVolume(volume["Name"])}>Delete</button>
                    </li>
                ))}
            </ul>
            {volumeError && <p className="error">{volumeError}</p>}
            <button className="create-container-button" type="button" onClick={openVolumeDialog}>+ New</button>
            <dialog className="network-dialog" ref={volumeDialog}>
                <form className="create-container-form" onSubmit={handleCreateVolume}>
                    <h2>New Volume</h2>
                    <div className="form-field">
                        <label>
                            Name
                            <input
                                type="text"
                                value={volumeName}
                                onChange={(e) => setVolumeName(e.target.value)}
                                disabled={creatingVolume}
                                pattern={CONTAINER_NAME_PATTERN.source}
                                required
                            />
                        </label>
                    </div>
                    <div className="create-container-buttons">
                        <button type="button" disabled={creatingVolume} onClick={() => volumeDialog.current?.close()}>Cancel</button>
                        <button type="submit" disabled={creatingVolume}>Create</button>
                    </div>
                    {createVolumeError && <p className="error">{createVolumeError}</p>}
                </form>
            </dialog>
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