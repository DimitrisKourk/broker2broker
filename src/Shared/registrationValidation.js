//registration field rules, shared by the register form (live feedback) and the register service (enforcement)
//keys match the request body sent to /api/user/auth/register/submit-user-info
export const REGISTRATION_RULES = {
    name: {
        pattern: /^\p{L}[\p{L}' -]{1,49}$/u,
        message: "2-50 letters; spaces, hyphens and apostrophes allowed",
    },
    surname: {
        pattern: /^\p{L}[\p{L}' -]{1,49}$/u,
        message: "2-50 letters; spaces, hyphens and apostrophes allowed",
    },
    business_name: {
        pattern: /^[\p{L}\d][\p{L}\d&.,' -]{1,99}$/u,
        message: "2-100 characters; letters, digits and & . , - ' allowed",
    },
    afm: {
        pattern: /^\d{9}$/,
        message: "Must be a valid 9-digit AFM",
    },
    //the settlement of the registered office, picked from the location search; area_of_operation is
    //written by the server from it, never sent by the client
    proposed_location_id: {
        pattern: /^OTA-SET-\d{5}$/,
        message: "Pick the settlement of your registered office from the list",
    },
    email: {
        //254 is the longest valid address (and the users.email column)
        pattern: /^(?=.{6,254}$)[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        message: "Must be a valid email address",
    },
    phone_mobile: {
        pattern: /^(\+30)?69\d{8}$/,
        message: "Must be a Greek mobile number (69XXXXXXXX, optional +30)",
    },
    phone_landline: {
        pattern: /^(\+30)?2\d{9}$/,
        message: "Must be a Greek landline number (2XXXXXXXXX, optional +30)",
    },
    username: {
        pattern: /^[a-zA-Z0-9._]{3,20}$/,
        message: "3-20 characters; letters, digits, . and _ allowed",
    },
    password: {
        //72 is bcrypt's input limit - anything past it is silently ignored when hashing
        pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,72}$/,
        message: "8-72 characters with at least one uppercase letter, one lowercase letter and one digit",
    },
};

//Greek AFM check digit: weight the first 8 digits by 2^8..2^1, sum mod 11 mod 10 must equal the 9th digit
export const isValidAFM = (afm) => {
    if (!/^\d{9}$/.test(afm) || afm === "000000000") return false;
    let sum = 0;
    for (let i = 0; i < 8; i++) {
        sum += Number(afm[i]) * 2 ** (8 - i);
    }
    return (sum % 11) % 10 === Number(afm[8]);
};

export const isValidField = (field, value) => {
    if (typeof value !== "string" || !REGISTRATION_RULES[field].pattern.test(value)) return false;
    if (field === "afm") return isValidAFM(value);
    return true;
};

//returns {field: message} for every invalid field - empty object means the data is valid
export const validateRegistration = (data) => {
    const errors = {};
    for (const field of Object.keys(REGISTRATION_RULES)) {
        if (!isValidField(field, data?.[field])) {
            errors[field] = REGISTRATION_RULES[field].message;
        }
    }
    return errors;
};
