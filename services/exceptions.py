class ServiceError(Exception):
    """Base error raised by service modules and mapped to HTTP codes by routers."""


class ValidationError(ServiceError):
    pass


class PayloadTooLargeError(ServiceError):
    pass


class RateLimitExceededError(ServiceError):
    pass


class ConfigurationError(ServiceError):
    pass


class UpstreamBusyError(ServiceError):
    pass


class UpstreamServiceError(ServiceError):
    pass