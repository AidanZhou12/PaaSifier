import { request } from './users'

export interface ProjectResponse {
    id: number;
    name: string;
    crn: string;
    href: string;
    ibm_id: string;
    status: string;
}

// Calls GET /projects (get_projects in backend/routers/projects.py).
// request() adds the access token, and refreshes it and retries once if it has expired.
export function getProjects(): Promise<ProjectResponse[]> {
    return request<ProjectResponse[]>('GET', '/projects', undefined, 'Failed to load projects');
}

export function createProject(name: string): Promise<ProjectResponse> {
    return request<ProjectResponse>('POST', '/projects/create', { name }, 'Failed to create project');
}

export function deleteProject(id: number): Promise<void> {
    return request('DELETE', `/projects/${id}`, undefined, 'Failed to delete project');
}

export function getProject(id: number): Promise<ProjectResponse> {
    return request<ProjectResponse>('GET', `/projects/${id}`, undefined, 'Failed to load project');
}

export interface ApplicationCreate {
    name: string;
    image_reference: string;
    min_instances: number;
    max_instances: number;
}

export interface ApplicationResponse {
    id: number;
    name: string;
    image_reference: string;
    min_instances: number;
    max_instances: number
    href: string
    ibm_id: string
    status: string
    endpoint: string | null;
}

export function createApplication(data: ApplicationCreate, project_id: number): Promise<ApplicationResponse> {
    return request<ApplicationResponse>('POST', `/projects/${project_id}/apps`, data, 'Failed to create application');
}

export function getApplications(project_id: number): Promise<ApplicationResponse[]> {
    return request<ApplicationResponse[]>('GET', `/projects/${project_id}/apps`, undefined, 'Failed to fetch applications');
}

export function getApplication(project_id: number, app_name: string): Promise<ApplicationResponse> {
    // encodeURIComponent keeps the name safe to put in a URL
    return request<ApplicationResponse>('GET', `/projects/${project_id}/apps/${encodeURIComponent(app_name)}`, undefined, 'Failed to load application');
}

export function deleteApplication(project_id: number, app_name: string): Promise<void> {
    return request<void>('DELETE', `/projects/${project_id}/apps/${encodeURIComponent(app_name)}`, undefined, 'Failed to delete application');
}

// How often pages check on apps that are still deploying
export const APP_POLL_INTERVAL_MS = 5000;

// Apps in these statuses aren't running yet: their link isn't usable, and pages keep checking on them.
// Matches APP_DEPLOYING_STATUSES in backend/routers/projects.py, where the backend asks IBM for fresh data.
export function isDeploying(status: string): boolean {
    return status === 'deploying' || status === 'pending';
}

// Projects in these statuses are still being set up by IBM, so the dashboard keeps checking on them.
// Matches PROJECT_PENDING_STATUSES in backend/routers/projects.py, where the backend asks IBM for fresh data.
export function isProjectPending(status: string): boolean {
    return status === 'creating' || status === 'preparing' || status === 'pending';
}
