export const ROLES = {
    ADMIN: 10,
    SUPER_ADMIN: 69,
};

export function isAdmin(user) {
    return !!user && (user.role === ROLES.ADMIN || user.role === ROLES.SUPER_ADMIN);
}

//a numeric role's status group, for colouring status badges: admin (10/69), active member (>=1),
//pending approval (0), or inactive (declined, restricted, no plan)
export function roleGroup(role) {
    if (role >= ROLES.ADMIN) return 'admin';
    if (role >= 1) return 'active';
    if (role === 0) return 'pending';
    return 'inactive';
}
