import './pages.css'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { CONTAINER_NAME_PATTERN } from '../api/containers'
import { createContainer } from '../api/containers'
import { ApiError } from '../api/users'

function Create() {
    const [name, setName] = useState("")
    const [image, setImage] = useState("")
    const [envs, setEnvs] = useState<Record<string, string>>({})
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState("")
    const navigate = useNavigate()

    async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) : Promise<void> {
        e.preventDefault();
        setLoading(true)
        try {
            await createContainer({name, image, envs : {}});
            navigate("/dashboard");
            setError("")
        }
        catch(err) {
            setError(err instanceof ApiError ? err.message : "Something went wrong");
        }
        finally {
            setLoading(false)
        }
    }

    return (
        <main>
            <h1>New Container</h1>
            {error && <p className="error">{error}</p>}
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
                <div className="create-container-buttons">
                    <button type="button" disabled={loading} onClick={() => navigate("/dashboard")}>Cancel</button>
                    <button type="submit" disabled={loading}>Create</button>
                </div>
            </form>
        </main>
    )
}

export default Create