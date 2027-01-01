import { request } from './users'

// "create" is reserved (case-insensitively) because /container/create is the new-container page
export const CONTAINER_NAME_PATTERN = /^(?![cC][rR][eE][aA][tT][eE]$)[a-zA-Z0-9][a-zA-Z0-9_.\-]*$/;
export const CONTAINER_NAME_ERROR =
    "Must start with a letter or number, may only contain letters, numbers, underscores, hyphens, and dots, and cannot be \"create\".";

export function validateContainerName(name: string): string | null {
    if (name.length === 0) return "Name is required.";
    if (!CONTAINER_NAME_PATTERN.test(name)) return CONTAINER_NAME_ERROR;
    return null;
}

export interface VolumeMount {
    volume: string;
    path: string;
    mode: "rw" | "ro";
}

export interface HealthCheck {
    command: string;
    interval: number;
    timeout: number;
    retries: number;
}

export interface ContainerCreate {
    name: string;
    image: string;
    envs: Record<string, string>;
    port?: number;
    networks?: string[];
    volumes?: VolumeMount[];
    healthcheck?: HealthCheck;
}

// The raw Podman inspect dict, limited to the fields the UI reads
export interface ContainerResponse {
    Id: string;
    Name: string;
    ImageName: string;
    Pod: string;
    State: { Status: string; Running: boolean; Health?: { Status: string } };
    HostConfig: { PortBindings: Record<string, { HostPort: string }[]> | null };
}

// "running" or, when a healthcheck is defined, "running (healthy)"
export function formatStatus(status: string, health?: string): string {
    return health ? `${status} (${health})` : status
}

export function getContainers(): Promise<ContainerResponse[]> {
    return request<ContainerResponse[]>('GET', "/containers", undefined, "Failed to load containers")
}

export function createContainer(container: ContainerCreate): Promise<ContainerResponse> {
    return request<ContainerResponse>("POST", "/containers", container, "Failed to create container")
}

export function deleteContainer(name: string): Promise<void> {
    return request("DELETE", `/containers/${encodeURIComponent(name)}/remove`, undefined, "Failed to delete container")
}

export function startContainer(name: string): Promise<ContainerResponse> {
    return request("POST", `/containers/${encodeURIComponent(name)}/start`, undefined, "Failed to start container")
}

export function stopContainer(name: string): Promise<ContainerResponse> {
    return request("POST", `/containers/${encodeURIComponent(name)}/stop`, undefined, "Failed to stop container")
}

export function getContainer(name: string): Promise<ContainerResponse> {
    return request("GET", `/containers/${encodeURIComponent(name)}`, undefined, "Failed to load container")
}

export function getContainerLogs(name: string, since?: number): Promise<string[]> {
    const url = since !== undefined
        ? `/containers/${encodeURIComponent(name)}/logs?since=${since}`
        : `/containers/${encodeURIComponent(name)}/logs`;
    return request<string[]>("GET", url, undefined, "Failed to load container logs")
}
