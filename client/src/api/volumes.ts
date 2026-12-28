import { request } from './users'

export interface VolumeCreate {
    name: string;
}

// The raw Podman volume dict, limited to the fields the UI reads
export interface VolumeAttributes {
    Name: string;
}

export function getVolumes(): Promise<VolumeAttributes[]> {
    return request<VolumeAttributes[]>("GET", "/volumes", undefined, "Failed to load volumes")
}

export function createVolume(volume: VolumeCreate): Promise<VolumeAttributes> {
    return request<VolumeAttributes>("POST", "/volumes", volume, "Failed to create volume")
}

export function deleteVolume(name: string): Promise<void> {
    return request("DELETE", `/volumes/${encodeURIComponent(name)}/remove`, undefined, "Failed to delete volume")
}
