//thrown by services when the requestor isn't allowed what they asked for, so controllers can answer 403 instead of 500
export class ForbiddenError extends Error {
    constructor(message) {
        super(message);
        this.name = "ForbiddenError";
    }
}
