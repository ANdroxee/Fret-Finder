package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"mime/multipart"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/tabai/backend/internal/db"
	"github.com/tabai/backend/internal/models"
)

func main() {
	// Initialize database connection
	// In production, this DSN should come from environment variables.
	dsn := "host=localhost user=tabai password=tabai_password dbname=tabai_db port=5432 sslmode=disable TimeZone=UTC"
	db.InitDB(dsn)

	r := chi.NewRouter()

	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	// Basic CORS setup for the MVP frontend
	r.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{"http://localhost:3000"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type", "X-CSRF-Token"},
		ExposedHeaders:   []string{"Link"},
		AllowCredentials: true,
		MaxAge:           300,
	}))

	r.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
		w.Write([]byte("OK"))
	})

	r.Route("/api", func(r chi.Router) {
		r.Post("/analyze", handleAnalyze)
		r.Get("/tab/{id}", handleGetTab)
		r.Put("/tab/{id}", handleUpdateTab)
		r.Post("/export", handleExport)
	})

	log.Println("Server starting on :8080...")
	if err := http.ListenAndServe(":8080", r); err != nil {
		log.Fatalf("Server failed to start: %v", err)
	}
}

func handleAnalyze(w http.ResponseWriter, r *http.Request) {
	err := r.ParseMultipartForm(10 << 20) // 10 MB
	if err != nil {
		http.Error(w, "Unable to parse form", http.StatusBadRequest)
		return
	}

	file, handler, err := r.FormFile("file")
	if err != nil {
		http.Error(w, "Error retrieving file", http.StatusBadRequest)
		return
	}
	defer file.Close()

	body := &bytes.Buffer{}
	writer := multipart.NewWriter(body)
	part, err := writer.CreateFormFile("file", handler.Filename)
	if err != nil {
		http.Error(w, "Error creating multipart request", http.StatusInternalServerError)
		return
	}
	_, err = io.Copy(part, file)
	writer.Close()

	req, err := http.NewRequest("POST", "http://localhost:8081/analyze", body)
	if err != nil {
		http.Error(w, "Error creating request to analyzer", http.StatusInternalServerError)
		return
	}
	req.Header.Set("Content-Type", writer.FormDataContentType())

	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil || resp.StatusCode != 200 {
		log.Printf("Analyzer error: %v", err)
		http.Error(w, "Failed to analyze audio", http.StatusInternalServerError)
		return
	}
	defer resp.Body.Close()

	respBody, _ := io.ReadAll(resp.Body)

	// Save to database
	tab := models.Tab{
		Title:       handler.Filename,
		SourceType:  "file",
		ContentJSON: string(respBody),
	}
	if err := db.DB.Create(&tab).Error; err != nil {
		log.Printf("DB Create error: %v", err)
		http.Error(w, "Failed to save tab", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(tab)
}

func handleGetTab(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var tab models.Tab
	if err := db.DB.First(&tab, id).Error; err != nil {
		http.Error(w, "Tab not found", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(tab)
}

func handleUpdateTab(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	var tab models.Tab
	if err := db.DB.First(&tab, id).Error; err != nil {
		http.Error(w, "Tab not found", http.StatusNotFound)
		return
	}

	var input struct {
		ContentJSON string `json:"contentJson"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid input", http.StatusBadRequest)
		return
	}

	tab.ContentJSON = input.ContentJSON
	if err := db.DB.Save(&tab).Error; err != nil {
		http.Error(w, "Failed to update tab", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(tab)
}

func handleExport(w http.ResponseWriter, r *http.Request) {
	var input struct {
		ContentJSON string `json:"contentJson"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid input", http.StatusBadRequest)
		return
	}

	w.Header().Set("Content-Disposition", "attachment; filename=tab.json")
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(input.ContentJSON))
}
