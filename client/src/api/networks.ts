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