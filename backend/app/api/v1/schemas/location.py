"""Location schemas."""

from datetime import datetime
from typing import Optional, Literal

from pydantic import Field

from app.api.v1.schemas.base import BaseSchema, TimestampMixin


VenueType = Literal["gym", "studio", "outdoor", "home", "pool", "other"]
TravelMode = Literal["driving", "transit", "walking", "cycling"]


class LocationBase(BaseSchema):
    """Base location fields."""

    name: str = Field(..., min_length=1, max_length=255)
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    is_default: bool = False
    sort_index: int = 0
    venue_type: Optional[VenueType] = None
    always_available: bool = False


class LocationCreate(LocationBase):
    """Schema for creating a location."""

    pass


class LocationUpdate(BaseSchema):
    """Schema for updating a location."""

    name: Optional[str] = Field(None, min_length=1, max_length=255)
    address: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    icon: Optional[str] = None
    color: Optional[str] = None
    is_default: Optional[bool] = None
    sort_index: Optional[int] = None
    venue_type: Optional[VenueType] = None
    always_available: Optional[bool] = None


class LocationResponse(LocationBase, TimestampMixin):
    """Schema for location response."""

    id: str


class LocationTravelTimeBase(BaseSchema):
    """Base travel time fields."""

    travel_minutes: int = Field(..., ge=1)
    travel_mode: TravelMode = "driving"


class LocationTravelTimeCreate(LocationTravelTimeBase):
    """Schema for creating a travel time."""

    from_location_id: str
    to_location_id: str


class LocationTravelTimeResponse(LocationTravelTimeBase, TimestampMixin):
    """Schema for travel time response."""

    id: str
    from_location_id: str
    to_location_id: str
