package models

import (
	"time"

	"gorm.io/gorm"
)

type User struct {
	ID        uint           `gorm:"primarykey" json:"id"`
	CreatedAt time.Time      `json:"createdAt"`
	UpdatedAt time.Time      `json:"updatedAt"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`
	Username  string         `gorm:"uniqueIndex;not null" json:"username"`
	Email     string         `gorm:"uniqueIndex;not null" json:"email"`
	Tabs      []Tab          `gorm:"foreignKey:UserID" json:"tabs,omitempty"`
}

type Tab struct {
	ID          uint           `gorm:"primarykey" json:"id"`
	CreatedAt   time.Time      `json:"createdAt"`
	UpdatedAt   time.Time      `json:"updatedAt"`
	DeletedAt   gorm.DeletedAt `gorm:"index" json:"-"`
	Title       string         `gorm:"not null" json:"title"`
	Artist      string         `json:"artist"`
	SourceType  string         `json:"sourceType"` // e.g., "file", "youtube"
	SourceURL   string         `json:"sourceUrl"`
	ContentJSON string         `gorm:"type:text;not null" json:"contentJson"` // The actual tab data
	UserID      *uint          `json:"userId"`                                // Make it optional for guests in MVP
}
