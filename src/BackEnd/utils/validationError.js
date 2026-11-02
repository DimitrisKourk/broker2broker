//thrown by services on invalid client input so controllers can answer 400 instead of 500
export class ValidationError extends Error {
    constructor(message, errors = {}) {
        super(message);
        this.name = "ValidationError";
        this.errors = errors;
    }
}
