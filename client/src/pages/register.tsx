import { Link, useNavigate } from 'react-router'
import { useState, useCallback, useMemo } from 'react'
import './pages.css'
import { createUser, ApiError } from '../api/users'

function Register() {
    const [username, setUsername] = useState('');
    const [password1, setPassword1] = useState('');
    const [password2, setPassword2] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const passwordsMatch = useMemo(
        () => password2 === '' || password1 === password2,
        [password1, password2]
    );

    const handleSubmit = useCallback(async (e: React.SyntheticEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError('');
        if (password1 !== password2) {
            setError('Passwords do not match');
            return;
        }
        setLoading(true);
        try {
            await createUser({ username, password: password1 });
            navigate('/dashboard');
        } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Something went wrong');
        } finally {
            setLoading(false);
        }
    }, [username, password1, password2, navigate]);

    return (
        <main>
            <h1>Start deploying with us</h1>
            <div className="registration-page">
                <form className="registration-form" onSubmit={handleSubmit}>
                    <div className="form-field">
                        <label>
                            Username
                            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Password
                            <input type="password" value={password1} onChange={(e) => setPassword1(e.target.value)} required />
                        </label>
                    </div>
                    <div className="form-field">
                        <label>
                            Confirm Password
                            <input type="password" value={password2} onChange={(e) => setPassword2(e.target.value)} required />
                        </label>
                    </div>
                    {password2 !== '' && !passwordsMatch && (
                        <p className="error">Passwords do not match</p>
                    )}
                    {error && <p className="error">{error}</p>}
                    <button type="submit" disabled={loading || !passwordsMatch}>Create Account</button>
                </form>
                <Link to="/login">Already have an account?</Link>
            </div>
        </main>
    );
}

export default Register;