import './pages.css'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { CONTAINER_NAME_PATTERN, type HealthCheck, type VolumeMount } from '../api/containers'
import { createContainer } from '../api/containers'
import { getNetworks, type NetworkAttributes } from '../api/networks'
import { getVolumes, type VolumeAttributes } from '../api/volumes'
import { ApiError } from '../api/users'

const MODE_LABELS: Record<VolumeMount["mode"], string> = { rw: "Read-write", ro: "Read-only" }

function Create() {
    const [name, setName] = useState("")
    const [image, setImage] = useState("")
    const [port, setPort] = useState("")
    const [envRows, setEnvRows] = useState<{ key: string; value: string }[]>([])
    const [networks, setNetworks] = useState<NetworkAttributes[]>([])
    const [selectedNetworks, setSelectedNetworks] = useState<string[]>([])
    const [volumes, setVolumes] = useState<VolumeAttributes[]>([])
    const [mounts, setMounts] = useState<VolumeMount[]>([])
    const [mountVolume, setMountVolume] = useState("")
    const [mountPath, setMountPath] = useState("")
    const [mountMode, setMountMode] = useState<VolumeMount["mode"]>("rw")
    const [mountError, setMountError] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const networkSelect = useRef<HTMLDetailsElement>(null)
    const volumeSelect = useRef<HTMLDetailsElement>(null)
    const mountDialog = useRef<HTMLDialogElement>(null)
    const envDialog = useRef<HTMLDialogElement>(null)
    const [envKey, setEnvKey] = useState("")
    const [envValue, setEnvValue] = useState("")
    const healthDialog = useRef<HTMLDialogElement>(null)
    const [healthcheck, setHealthcheck] = useState<HealthCheck | null>(null)
    const [healthCommand, setHealthCommand] = useState("")
    const [healthInterval, setHealthInterval] = useState("")
    const [healthTimeout, setHealthTimeout] = useState("")
    const [healthRetries, setHealthRetries] = useState("")
    const navigate = useNavigate()

    useEffect(() => {
        getNetworks()
            .then(setNetworks)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load networks"))
    }, [])

    useEffect(() => {
        getVolumes()
            .then(setVolumes)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load volumes"))
    }, [])

    useEffect(() => {
        function closeOnOutsideClick(e: MouseEvent) {
            for (const select of [networkSelect.current, volumeSelect.current]) {
                if (select && !select.contains(e.target as Node)) {
                    select.open = false
                }
            }
        }
        document.addEventListener("click", closeOnOutsideClick)
        return () => document.removeEventListener("click", closeOnOutsideClick)
    }, [])

    function toggleNetwork(networkName: string) {
        setSelectedNetworks(names => names.includes(networkName) ? names.filter(n => n !== networkName) : [...names, networkName])
    }

    function openEnvDialog() {
        setEnvKey("")
        setEnvValue("")
        envDialog.current?.showModal()
    }

    function handleAddEnv(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setEnvRows(rows => [...rows, { key: envKey, value: envValue }])
        envDialog.current?.close()
    }

    function removeEnvRow(index: number) {
        setEnvRows(rows => rows.filter((_, i) => i !== index))
    }

    function openHealthDialog() {
        setHealthCommand("")
        setHealthInterval("")
        setHealthTimeout("")
        setHealthRetries("")
        healthDialog.current?.showModal()
    }

    function handleAddHealthcheck(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        setHealthcheck({
            command: healthCommand.trim(),
            interval: Number(healthInterval),
            timeout: Number(healthTimeout),
            retries: Number(healthRetries),
        })
        healthDialog.current?.close()
    }

    function openMountDialog() {
        setMountVolume("")
        setMountPath("")
        setMountMode("rw")
        setMountError("")
        mountDialog.current?.showModal()
    }

    function selectMountVolume(volumeName: string) {
        setMountVolume(volumeName)
        if (volumeSelect.current) volumeSelect.current.open = false
    }

    function handleAddMount(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault()
        if (!mountVolume) {
            setMountError("Select a volume")
            return
        }
        setMounts(rows => [...rows, { volume: mountVolume, path: mountPath, mode: mountMode }])
        mountDialog.current?.close()
    }

    function removeMount(index: number) {
        setMounts(rows => rows.filter((_, i) => i !== index))
    }

    async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) : Promise<void> {
        e.preventDefault()
        setLoading(true)
        try {
            const envs = Object.fromEntries(envRows.map(r => [r.key, r.value]))
            await createContainer({ name, image, envs, port: port ? Number(port) : undefined, networks: selectedNetworks, volumes: mounts, healthcheck: healthcheck ?? undefined })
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
            <h1 className="create-page-title">New Container</h1>
            <form className="create-container-form create-page-form" onSubmit={handleSubmit}>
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
                                : selectedNetworks.join(", ")}
                        </summary>
                        <div className="network-options">
                            {networks.length === 0 && <span>No networks</span>}
                            {networks.map((network) => (
                                <label key={network["name"]}>
                                    <input
                                        type="checkbox"
                                        checked={selectedNetworks.includes(network["name"])}
                                        onChange={() => toggleNetwork(network["name"])}
                                        disabled={loading}
                                    />
                                    {network["name"]}
                                </label>
                            ))}
                        </div>
                    </details>
                </div>
                <div className="form-field">
                    <span className="env-label">Volume Mounts</span>
                    {mounts.map((mount, i) => (
                        <div key={i} className="env-row">
                            <span>{mount.volume}</span>
                            <span>{mount.path}</span>
                            <button type="button" className="env-remove" onClick={() => removeMount(i)} disabled={loading}>×</button>
                        </div>
                    ))}
                    <button type="button" className="env-add" onClick={openMountDialog} disabled={loading}>+ Add Mount</button>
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
                            <span>{row.key}</span>
                            <span>{row.value}</span>
                            <button type="button" className="env-remove" onClick={() => removeEnvRow(i)} disabled={loading}>×</button>
                        </div>
                    ))}
                    <button type="button" className="env-add" onClick={openEnvDialog} disabled={loading}>+ Add Variable</button>
                </div>
                <div className="form-field">
                    <span className="env-label">Healthcheck</span>
                    {healthcheck && (
                        <div className="env-row">
                            <span>{healthcheck.command}</span>
                            <span>{healthcheck.interval}s / {healthcheck.timeout}s / {healthcheck.retries}x</span>
                            <button type="button" className="env-remove" onClick={() => setHealthcheck(null)} disabled={loading}>×</button>
                        </div>
                    )}
                    {!healthcheck && <button type="button" className="env-add" onClick={openHealthDialog} disabled={loading}>+ Add Healthcheck</button>}
                </div>
                <div className="create-container-buttons">
                    <button type="button" disabled={loading} onClick={() => navigate("/dashboard")}>Cancel</button>
                    <button type="submit" disabled={loading}>Create</button>
                </div>
                {error && <p className="error">{error}</p>}
            </form>
            <dialog className="network-dialog" ref={mountDialog}>
                <form className="create-container-form" onSubmit={handleAddMount}>
                    <h2>New Volume Mount</h2>
                    <div className="form-field">
                        <span className="env-label">Volume</span>
                        <details className="network-select" ref={volumeSelect}>
                            <summary>{mountVolume || "Select volume"}</summary>
                            <div className="network-options">
                                {volumes.length === 0 && <span>No volumes</span>}
                                {volumes.map((volume) => (
                                    <label key={volume["Name"]}>
                                        <input
                                            type="radio"
                                            name="mount-volume"
                                            checked={mountVolume === volume["Name"]}
                                            onChange={() => selectMountVolume(volume["Name"])}
                                        />
                                        {volume["Name"]}
                                    </label>
                                ))}
                            </div>
                        </details>
                    </div>
                    <div className="form-field">
                        <label>
                            Mount Path
                            <input
                                type="text"
                                value={mountPath}
                                onChange={(e) => setMountPath(e.target.value)}
                                pattern="/.*"
                                placeholder="/path/in/container"
                                required
                            />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Permissions
                            <select value={mountMode} onChange={(e) => setMountMode(e.target.value as VolumeMount["mode"])}>
                                <option value="rw">{MODE_LABELS.rw}</option>
                                <option value="ro">{MODE_LABELS.ro}</option>
                            </select>
                        </label>
                    </div>
                    <div className="create-container-buttons">
                        <button type="button" onClick={() => mountDialog.current?.close()}>Cancel</button>
                        <button type="submit">Add</button>
                    </div>
                    {mountError && <p className="error">{mountError}</p>}
                </form>
            </dialog>
            <dialog className="network-dialog" ref={envDialog}>
                <form className="create-container-form" onSubmit={handleAddEnv}>
                    <h2>New Environment Variable</h2>
                    <div className="form-field">
                        <label>
                            Key
                            <input type="text" value={envKey} onChange={(e) => setEnvKey(e.target.value)} placeholder="KEY" required />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Value
                            <input type="text" value={envValue} onChange={(e) => setEnvValue(e.target.value)} placeholder="VALUE" />
                        </label>
                    </div>
                    <div className="create-container-buttons">
                        <button type="button" onClick={() => envDialog.current?.close()}>Cancel</button>
                        <button type="submit">Add</button>
                    </div>
                </form>
            </dialog>
            <dialog className="network-dialog" ref={healthDialog}>
                <form className="create-container-form" onSubmit={handleAddHealthcheck}>
                    <h2>New Healthcheck</h2>
                    <div className="form-field">
                        <label>
                            Command
                            <input type="text" value={healthCommand} onChange={(e) => setHealthCommand(e.target.value)} pattern=".*\S.*" placeholder="curl -f http://localhost/" required />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Interval (seconds)
                            <input type="number" value={healthInterval} onChange={(e) => setHealthInterval(e.target.value)} min={1} step={1} required />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Timeout (seconds)
                            <input type="number" value={healthTimeout} onChange={(e) => setHealthTimeout(e.target.value)} min={1} step={1} required />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Retries
                            <input type="number" value={healthRetries} onChange={(e) => setHealthRetries(e.target.value)} min={1} step={1} required />
                        </label>
                    </div>
                    <div className="create-container-buttons">
                        <button type="button" onClick={() => healthDialog.current?.close()}>Cancel</button>
                        <button type="submit">Add</button>
                    </div>
                </form>
            </dialog>
        </main>
    )
}

export default Create