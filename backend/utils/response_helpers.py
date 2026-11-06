from flask import jsonify, Response


def api_response(
    data=None,
    message: str = "Success",
    status_code: int = 200,
    success: bool = True,
    **kwargs
) -> tuple[Response, int]:
    """Standardized API JSON response helper."""
    payload = {
        "success": success,
        "message": message,
    }
    if data is not None:
        payload["data"] = data
        
    for k, v in kwargs.items():
        payload[k] = v
        
    return jsonify(payload), status_code


def error_response(
    message: str = "An error occurred",
    status_code: int = 400,
    errors=None,
    **kwargs
) -> tuple[Response, int]:
    """Standardized API Error response helper."""
    payload = {
        "success": False,
        "error": message,
    }
    if errors is not None:
        payload["details"] = errors
        
    for k, v in kwargs.items():
        payload[k] = v
        
    return jsonify(payload), status_code
