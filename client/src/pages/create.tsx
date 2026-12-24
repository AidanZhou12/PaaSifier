import './pages.css'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CONTAINER_NAME_PATTERN } from '../api/containers'
import { createContainer } from '../api/containers'
import { getNetworks, type NetworkResponse } from '../api/networks'
import { ApiError } from '../api/users'

function Create() {
    const [name, setName] = useState("")
    const [image, setImage] = useState("")
    const [port, setPort] = useState("")
    const [envRows, setEnvRows] = useState<{ key: string; value: string }[]>([])
    const [networks, setNetworks] = useState<NetworkResponse[]>([])
    const [selectedNetworks, setSelectedNetworks] = useState<number[]>([])
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const networkSelect = useRef<HTMLDetailsElement>(null)
    const navigate = useNavigate()

    useEffect(() => {
        getNetworks()
            .then(setNetworks)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load networks"))
    }, [])

    useEffect(() => {
        function closeOnOutsideClick(e: MouseEvent) {
            if (networkSelect.current && !networkSelect.current.contains(e.target as Node)) {
                networkSelect.current.open = false
            }
        }
        document.addEventListener("click", closeOnOutsideClick)
        return () => document.removeEventListener("click", closeOnOutsideClick)
    }, [])

    function toggleNetwork(id: number) {
        setSelectedNetworks(ids => ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id])
    }

    function addEnvRow() {
        setEnvRows(rows => [...rows, { key: "", value: "" }])
    }

    function removeEnvRow(index: number) {
        setEnvRows(rows => rows.filter((_, i) => i !== index))
    }

    function updateEnvRow(index: number, field: "key" | "value", val: string) {
        setEnvRows(rows => rows.map((row, i) => i === index ? { ...row, [field]: val } : row))
    }

    async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) : Promise<void> {
        e.preventDefault()
        setLoading(true)
        try {
            const envs = Object.fromEntries(envRows.map(r => [r.key, r.value]))
            await createContainer({ name, image, envs, port: port ? Number(port) : undefined, networks: selectedNetworks })
            navigate("/dashboard")
            setError("")
        }
        catch(err) {
            setError(err instanceof ApiError ? err.message : "Something went wrong")
        }
        finally {
            setLoading(false)
        }
    }

    return (
        <main>
            <h1>New Container</h1>
            <form className="create-container-form" onSubmit={handleSubmit}>
                <div className="form-field">
                    <label>
                        Name
                        <input type="text" value={name} onChange={(e) => setName(e.target.value)} disabled={loading} pattern={CONTAINER_NAME_PATTERN.source}/>
                    </label>
                </div>
                <div className="form-field">
                    <label>
                        Image
                        <input type="text" value={image} onChange={(e) => setImage(e.target.value)} disabled={loading} placeholder="docker.io/namespace/repository:tag"/>
                    </label>
                </div>
                <div className="form-field">
                    <span className="env-label">Networks</span>
                    <details className="network-select" ref={networkSelect}>
                        <summary>
                            {selectedNetworks.length === 0
                                ? "Select networks"
                                : networks.filter(n => selectedNetworks.includes(n.id)).map(n => n.attributes["name"]).join(", ")}
                        </summary>
                        <div className="network-options">
                            {networks.length === 0 && <span>No networks</span>}
                            {networks.map((network) => (
                                <label key={network.id}>
                                    <input
                                        type="checkbox"
                                        checked={selectedNetworks.includes(network.id)}
                                        onChange={() => toggleNetwork(network.id)}
                                        disabled={loading}
                                    />
                                    {network.attributes["name"]}
                                </label>
                            ))}
                        </div>
                    </details>
                </div>
                <div className="form-field">
                    <label>
                        Listening Port
                        <input
                            type="number"
                            value={port}
                            onChange={(e) => setPort(e.target.value)}
                            disabled={loading}
                            min={1}
                            max={65535}
                            step={1}
                            placeholder="Optional"
                        />
                    </label>
                </div>
                <div className="form-field">
                    <span className="env-label">Environment Variables</span>
                    {envRows.map((row, i) => (
                        <div key={i} className="env-row">
                            <input
                                type="text"
                                placeholder="KEY"
                                value={row.key}
                                onChange={e => updateEnvRow(i, "key", e.target.value)}
                                disabled={loading}
                            />
                            <input
                                type="text"
                                placeholder="VALUE"
                                value={row.value}
                                onChange={e => updateEnvRow(i, "value", e.target.value)}
                                disabled={loading}
                            />
                            <button type="button" className="env-remove" onClick={() => removeEnvRow(i)} disabled={loading}>×</button>
                        </div>
                    ))}
                    <button type="button" className="env-add" onClick={addEnvRow} disabled={loading}>+ Add Variable</button>
                </div>
                <div className="create-container-buttons">
                    <button type="button" disabled={loading} onClick={() => navigate("/dashboard")}>Cancel</button>
                    <button type="submit" disabled={loading}>Create</button>
                </div>
                {error && <p className="error">{error}</p>}
            </form>
        </main>
    )
}

export default Create