import './pages.css'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { CONTAINER_NAME_PATTERN, type VolumeMount } from '../api/containers'
import { createPodContainer } from '../api/pods'
import { getVolumes, type VolumeAttributes } from '../api/volumes'
import { ApiError } from '../api/users'

const MODE_LABELS: Record<VolumeMount["mode"], string> = { rw: "Read-write", ro: "Read-only" }

function New() {
    const { name: podName = "" } = useParams()
    const [name, setName] = useState("")
    const [image, setImage] = useState("")
    const [envRows, setEnvRows] = useState<{ key: string; value: string }[]>([])
    const [volumes, setVolumes] = useState<VolumeAttributes[]>([])
    const [mounts, setMounts] = useState<VolumeMount[]>([])
    const [mountVolume, setMountVolume] = useState("")
    const [mountPath, setMountPath] = useState("")
    const [mountMode, setMountMode] = useState<VolumeMount["mode"]>("rw")
    const [mountError, setMountError] = useState("")
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const volumeSelect = useRef<HTMLDetailsElement>(null)
    const mountDialog = useRef<HTMLDialogElement>(null)
    const envDialog = useRef<HTMLDialogElement>(null)
    const [envKey, setEnvKey] = useState("")
    const [envValue, setEnvValue] = useState("")
    const navigate = useNavigate()
    const { state } = useLocation()

    useEffect(() => {
        getVolumes()
            .then(setVolumes)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load volumes"))
    }, [])

    useEffect(() => {
        function closeOnOutsideClick(e: MouseEvent) {
            const select = volumeSelect.current
            if (select && !select.contains(e.target as Node)) {
                select.open = false
            }
        }
        document.addEventListener("click", closeOnOutsideClick)
        return () => document.removeEventListener("click", closeOnOutsideClick)
    }, [])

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
            await createPodContainer(podName, { name, image, envs, volumes: mounts })
            navigate(`/pod/${encodeURIComponent(podName)}`, { state })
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
                <div className="create-container-buttons">
                    <button type="button" disabled={loading} onClick={() => navigate(`/pod/${encodeURIComponent(podName)}`, { state })}>Cancel</button>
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
        </main>
    )
}

export default New
