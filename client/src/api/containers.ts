import { request } from './users'

export const CONTAINER_NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_.\-]*$/;
export const CONTAINER_NAME_ERROR =
    "Must start with a letter or number, and may only contain letters, numbers, underscores, hyphens, and dots.";

export function validateContainerName(name: string): string | null {
    if (name.length === 0) return "Name is required.";
    if (!CONTAINER_NAME_PATTERN.test(name)) return CONTAINER_NAME_ERROR;
    return null;
}

export interface ContainerCreate {
    name: string;
    image: string;
    envs: Record<string, string>;
    port?: number;
    networks?: number[];
}

export interface ContainerResponse {
    id: number;
    user_id: number;
    envs: Record<string, string> | null;
    attributes: Record<string, any>;
}

export function getContainers(): Promise<ContainerResponse[]> {
    return request<ContainerResponse[]>('GET', "/containers", undefined, "Failed to load containers")
}

export function createContainer(container: ContainerCreate): Promise<ContainerResponse> {
    return request<ContainerResponse>("POST", "/containers", container, "Failed to create container")
}

export function deleteContainer(id: number): Promise<void> {
    return request("DELETE", `/containers/${id}/remove`, undefined, "Failed to delete container")
}

export function startContainer(id: number): Promise<ContainerResponse> {
    return request("POST", `/containers/${id}/start`, undefined, "Failed to start container")
}

export function stopContainer(id: number): Promise<ContainerResponse> {
    return request("POST", `/containers/${id}/stop`, undefined, "Failed to stop container")
}

export function getContainer(id: number): Promise<ContainerResponse> {
    return request("GET", `/containers/${id}`, undefined, "Failed to load container")
}

export function getContainerLogs(id: number, since?: number): Promise<string[]> {
    const url = since !== undefined
        ? `/containers/${id}/logs?since=${since}`
        : `/containers/${id}/logs`;
    return request<string[]>("GET", url, undefined, "Failed to load container logs")
}
