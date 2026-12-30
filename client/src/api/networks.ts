import { request } from './users'
import type { ContainerResponse } from './containers'
import type { PodResponse } from './pods'

export interface NetworkCreate {
    name: string;
}

// The raw Podman network dict, limited to the fields the UI reads
export interface NetworkAttributes {
    name: string;
    subnets?: { gateway?: string; subnet?: string }[];
}

export interface NetworkResponse {
    attributes: NetworkAttributes;
    containers: ContainerResponse[];
    pods: PodResponse[];
}

export function getNetworks(): Promise<NetworkAttributes[]> {
    return request<NetworkAttributes[]>('GET', "/networks", undefined, "Failed to load networks")
}

export function getNetwork(name: string): Promise<NetworkResponse> {
    return request<NetworkResponse>("GET", `/networks/${encodeURIComponent(name)}`, undefined, "Failed to load network")
}

export function createNetwork(network: NetworkCreate): Promise<NetworkResponse> {
    return request<NetworkResponse>("POST", "/networks", network, "Failed to create network")
}

export function deleteNetwork(name: string): Promise<void> {
    return request("DELETE", `/networks/${encodeURIComponent(name)}/remove`, undefined, "Failed to delete network")
}

export function disconnectContainer(networkName: string, containerName: string): Promise<void> {
    return request("POST", `/networks/${encodeURIComponent(networkName)}/disconnect/${encodeURIComponent(containerName)}`, undefined, "Failed to disconnect container")
}

export function disconnectPod(networkName: string, podName: string): Promise<void> {
    return request("POST", `/networks/${encodeURIComponent(networkName)}/disconnect/pod/${encodeURIComponent(podName)}`, undefined, "Failed to disconnect pod")
}
