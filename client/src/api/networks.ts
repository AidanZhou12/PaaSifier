import { request } from './users'
import type { ContainerResponse } from './containers'

export interface NetworkCreate {
    name: string;
}

export interface NetworkResponse {
    id: number;
    user_id: number;
    attributes: Record<string, any>;
    containers: ContainerResponse[];
}

export function getNetworks(): Promise<NetworkResponse[]> {
    return request<NetworkResponse[]>('GET', "/networks", undefined, "Failed to load networks")
}

export function getNetwork(id: number): Promise<NetworkResponse> {
    return request<NetworkResponse>("GET", `/networks/${id}`, undefined, "Failed to load network")
}

export function createNetwork(network: NetworkCreate): Promise<NetworkResponse> {
    return request<NetworkResponse>("POST", "/networks", network, "Failed to create network")
}

export function deleteNetwork(id: number): Promise<void> {
    return request("DELETE", `/networks/${id}/remove`, undefined, "Failed to delete network")
}

export function disconnectContainer(networkId: number, containerId: number): Promise<void> {
    return request("POST", `/networks/${networkId}/disconnect/${containerId}`, undefined, "Failed to disconnect container")
}