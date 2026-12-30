import { request } from './users'
import type { ContainerCreate, ContainerResponse } from './containers'

export interface PodCreate {
    name: string;
    port?: number;
    networks?: string[];
}

// The raw Podman pod inspect dict, limited to the fields the UI reads
export interface PodResponse {
    Id: string;
    Name: string;
    State: string;
    InfraContainerID: string;
    InfraConfig: { PortBindings: Record<string, { HostPort: string }[]> | null };
    Containers: { Id: string; Name: string; State: string }[];
}

export function getPods(): Promise<PodResponse[]> {
    return request<PodResponse[]>('GET', "/pods", undefined, "Failed to load pods")
}

export function getPod(name: string): Promise<PodResponse> {
    return request<PodResponse>("GET", `/pods/${encodeURIComponent(name)}`, undefined, "Failed to load pod")
}

export function createPod(pod: PodCreate): Promise<PodResponse> {
    return request<PodResponse>("POST", "/pods", pod, "Failed to create pod")
}

export function startPod(name: string): Promise<PodResponse> {
    return request<PodResponse>("POST", `/pods/${encodeURIComponent(name)}/start`, undefined, "Failed to start pod")
}

export function stopPod(name: string): Promise<PodResponse> {
    return request<PodResponse>("POST", `/pods/${encodeURIComponent(name)}/stop`, undefined, "Failed to stop pod")
}

export function deletePod(name: string): Promise<void> {
    return request("DELETE", `/pods/${encodeURIComponent(name)}/remove`, undefined, "Failed to delete pod")
}

export function createPodContainer(podName: string, container: ContainerCreate): Promise<ContainerResponse> {
    return request<ContainerResponse>("POST", `/pods/${encodeURIComponent(podName)}`, container, "Failed to create container")
}
