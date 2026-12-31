import { useLocation, useNavigate } from 'react-router'

export type Crumb = { label: string; path: string }

// The trail (pages visited before this one, excluding the dashboard) lives in the
// router's history state, so it survives refresh and browser back/forward.
export function useTrail(current: Crumb) {
    const navigate = useNavigate();
    const trail: Crumb[] = useLocation().state?.trail ?? [];

    // Move forward from the current page. If the target is already in the trail, cut back to it.
    function goTo(target: Crumb) {
        const i = trail.findIndex(c => c.path === target.path);
        const next = i >= 0 ? trail.slice(0, i) : [...trail, current];
        navigate(target.path, { state: { trail: next } });
    }

    // Click a crumb in the navbar.
    function goBackTo(index: number) {
        navigate(trail[index].path, { state: { trail: trail.slice(0, index) } });
    }

    return { trail, goTo, goBackTo };
}
