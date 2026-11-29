//numeric users.role values (the roles table); the frontend uses the same numbers
const ROLES={
    DECLINED:-3,
    RESTRICTED:-2,
    NO_PLAN:-1,
    PENDING:0,
    BASIC:1,
    STANDARD:2,
    UNLIMITED:3,
    ENTERPRISE:4,
    ENTERPRISE_ASSOCIATE:5,
    ADMIN:10,
    SUPER_ADMIN:69,
};

//roles whose access zone is the whole country. Enterprise is a placeholder until its employee access controls exist
const COUNTRYWIDE_ROLES=[ROLES.UNLIMITED,ROLES.ENTERPRISE,ROLES.ADMIN,ROLES.SUPER_ADMIN];

//roles that see every property, Private included
const ADMIN_ROLES=[ROLES.ADMIN,ROLES.SUPER_ADMIN];

export {ROLES,COUNTRYWIDE_ROLES,ADMIN_ROLES};
