//thrown by services when the thing a request names doesn't exist, so controllers can answer 404 instead of 500
export class NotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = "NotFoundError";
    }
}
