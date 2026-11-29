import { useNavigate } from 'react-router'
import './pages.css'
import { useEffect, useRef, useState } from 'react'
import { getCurrentUser, logout, type UserResponse, ApiError } from '../api/users'
import { APP_POLL_INTERVAL_MS, createProject, getProjects, isProjectPending, type ProjectResponse } from '../api/projects'

function Dashboard() {
    const [user, setUser] = useState<UserResponse | null>(null);
    const [error, setError] = useState('');
    const [projects, setProjects] = useState<ProjectResponse[]>([]);
    const [loading, setLoading] = useState(false);
    const [newProjectName, setNewProjectName] = useState('');
    // Errors from the create form, kept separate from page errors like a failed project load
    const [createError, setCreateError] = useState('');
    const navigate = useNavigate();
    // Points at the <dialog> element so the button can open it
    const createDialogRef = useRef<HTMLDialogElement>(null);
    // Goes up whenever the list is changed locally (e.g. a project is created). A status check that
    // started before such a change is ignored, so its older list can't remove the new project.
    const listVersion = useRef(0);

    useEffect(() => {
        getCurrentUser()
            .then(setUser)
            .catch(() => {
                // Not logged in, or the session has ended (the refresh cookie was rejected)
                navigate('/login', { replace: true });
            });
    }, [navigate]);

    useEffect(() => {
        getProjects()
            .then(setProjects)
            .catch((err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'));
    }, []);

    // A new project starts as creating (then preparing/pending) while IBM sets it up
    const waitingOnProject = projects.some((project) => isProjectPending(project.status));

    // While any project is still being set up, fetch the list again every few seconds (the backend
    // asks IBM about those projects) so its status updates without a page refresh. Stops on its own
    // once every project is settled. Same approach as the app table in project.tsx.
    useEffect(() => {
        if (!waitingOnProject) {
            return;
        }
        let stopped = false;
        let timer: ReturnType<typeof setTimeout>;
        // setTimeout after each response (instead of setInterval) so requests never overlap
        const scheduleNext = () => {
            timer = setTimeout(async () => {
                const versionAtStart = listVersion.current;
                try {
                    const latest = await getProjects();
                    if (!stopped && listVersion.current === versionAtStart) setProjects(latest);
                } catch {
                    // A failed check keeps the list on screen; the next check tries again
                }
                if (!stopped) scheduleNext();
            }, APP_POLL_INTERVAL_MS);
        };
        scheduleNext();
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [waitingOnProject]);

    if (!user) {
        return null;
    }

    return (
        <main>
            <nav className="navbar">
                <span>{user.username}</span>
                <button className="navbar-path" onClick={() => navigate('/dashboard')}>Dashboard</button>
                <button onClick={async () => {await logout(); navigate('/login')}}>Log out</button>
            </nav>
            <h1>Projects</h1>
            {error && <p className="error">{error}</p>}
            <section className="project-page">
                {projects.map((project) => 
                <button className="project" onClick={() => navigate(`/project/${project.id}`)} key={project.id}>
                    {/* Shown in the box's top-left corner */}
                    <span className="project-status">{project.status}</span>
                    <h2>{project.name}</h2>
                </button>)}
                <button className="project create-project" type="button" onClick={() => {
                    // Start fresh every time: no leftover error or name from the last attempt
                    setCreateError('');
                    setNewProjectName('');
                    createDialogRef.current?.showModal();
                }}>Create project</button>
            </section>
            {/* Opens centered on top of the page. Closes with Escape, Cancel, or clicking the dimmed background,
                but not while a project is being created. */}
            <dialog
                ref={createDialogRef}
                className="modal"
                onCancel={(e) => {
                    // Fired when Escape is pressed
                    if (loading) {
                        e.preventDefault();
                    }
                }}
                onClick={(e) => {
                    // e.target is the <dialog> itself only when the click lands outside .modal-content
                    if (e.target === e.currentTarget && !loading) {
                        createDialogRef.current?.close();
                    }
                }}
            >
                <div className="modal-content">
                    <h2>Create a project</h2>
                    <form className="create-form" onSubmit={async (e) => {
                        e.preventDefault();
                        setCreateError('');
                        setLoading(true);
                        try {
                            const proj = await createProject(newProjectName);
                            listVersion.current += 1;
                            setProjects((current) => [proj, ...current]);
                            setNewProjectName('');
                            createDialogRef.current?.close();
                        }
                        catch (err) {
                            setCreateError(err instanceof ApiError ? err.message : "Something went wrong");
                        }
                        finally {
                            // Runs after success or failure
                            setLoading(false);
                        }
                    }}>
                        <div className="project-name-input">
                            <label>
                                Project name
                                <input type="text" value={newProjectName} onChange={(e) => setNewProjectName(e.target.value)} maxLength={128} required />
                            </label>
                        </div>
                        {createError && <p className="error">{createError}</p>}
                        {loading && <p>Creating...</p>}
                        <button type="button" disabled={loading} onClick={() => createDialogRef.current?.close()}>Cancel</button>
                        <button type="submit" disabled={loading}>Create</button>
                    </form>
                </div>
            </dialog>
        </main>
    );
}

export default Dashboard;
