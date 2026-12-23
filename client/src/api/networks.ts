import { request } from './users'

export interface NetworkCreate {
    name: string;
}

export interface NetworkResponse {
    id: number;
    user_id: number;
    attributes: Record<string, any>;
}

export function getNetworks(): Promise<NetworkResponse[]> {
    return request<NetworkResponse[]>('GET', "/networks", undefined, "Failed to load networks")
}

export function createNetwork(network: NetworkCreate): Promise<NetworkResponse> {
    return request<NetworkResponse>("POST", "/networks", network, "Failed to create network")
}

export function deleteNetwork(id: number): Promise<void> {
    return request("DELETE", `/networks/${id}/remove`, undefined, "Failed to delete network")
}