package main

import (
	"context"
	"encoding/json"
	"log"
	"math/rand"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/exporters/otlp/otlptrace/otlptracehttp"
	"go.opentelemetry.io/otel/propagation"
	"go.opentelemetry.io/otel/sdk/resource"
	sdktrace "go.opentelemetry.io/otel/sdk/trace"
	semconv "go.opentelemetry.io/otel/semconv/v1.26.0"
)

// -- OTel setup --

func initTracer(ctx context.Context) (func(), error) {
	endpoint := os.Getenv("OTLP_ENDPOINT")
	if endpoint == "" {
		endpoint = "http://localhost:4318"
	}

	exp, err := otlptracehttp.New(ctx,
		otlptracehttp.WithEndpointURL(endpoint+"/v1/traces"),
		otlptracehttp.WithInsecure(),
	)
	if err != nil {
		return nil, err
	}

	res := resource.NewWithAttributes(
		semconv.SchemaURL,
		semconv.ServiceName("crm-backend"),
	)

	tp := sdktrace.NewTracerProvider(
		sdktrace.WithBatcher(exp),
		sdktrace.WithResource(res),
	)
	otel.SetTracerProvider(tp)
	// Register W3C TraceContext propagator so otelhttp can extract
	// the traceparent header sent by the browser and continue the trace.
	otel.SetTextMapPropagator(propagation.NewCompositeTextMapPropagator(
		propagation.TraceContext{},
		propagation.Baggage{},
	))

	return func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		tp.Shutdown(ctx)
	}, nil
}

// -- Delay helpers --

func delayBetween(minMs, maxMs int) {
	ms := minMs + rand.Intn(maxMs-minMs+1)
	time.Sleep(time.Duration(ms) * time.Millisecond)
}

// -- Mock data --

type Holding struct {
	ID       int    `json:"id"`
	Name     string `json:"name"`
	Industry string `json:"industry"`
	Revenue  string `json:"revenue"`
	Founded  string `json:"founded"`
	HQ       string `json:"hq"`
}

type Organisation struct {
	ID        int    `json:"id"`
	Name      string `json:"name"`
	INN       string `json:"inn"`
	City      string `json:"city"`
	HoldingID int    `json:"holdingId"`
}

type Lead struct {
	ID      int    `json:"id"`
	Name    string `json:"name"`
	Status  string `json:"status"`
	Source  string `json:"source"`
	Amount  string `json:"amount"`
	Manager string `json:"manager"`
}

type Sale struct {
	ID          int    `json:"id"`
	Title       string `json:"title"`
	Stage       string `json:"stage"`
	Amount      string `json:"amount"`
	CloseDate   string `json:"closeDate"`
	Probability string `json:"probability"`
}

type Contact struct {
	ID    int    `json:"id"`
	Name  string `json:"name"`
	Role  string `json:"role"`
	Phone string `json:"phone"`
}

var holdings = map[int]Holding{
	1: {1, "Demo Holding Corp", "Finance", "$4.2B", "2001", "Moscow"},
	2: {2, "Tech Group Ltd", "Technology", "$1.8B", "2005", "Saint Petersburg"},
}

var organisations = map[int]Organisation{
	1: {1, "Alpha LLC", "7701234567", "Moscow", 1},
	2: {2, "Beta JSC", "7809876543", "Saint Petersburg", 1},
	3: {3, "Gamma Corp", "5401122334", "Novosibirsk", 2},
}

var holdingOrgs = map[int][]Organisation{
	1: {organisations[1], organisations[2]},
	2: {organisations[3]},
}

var leads = map[int]Lead{
	1: {1, "Alexey Ivanov", "New", "Website", "RUB 250 000", "Olga Kuznetsova"},
	2: {2, "Natalia Smirnova", "In Progress", "Referral", "RUB 500 000", "Pavel Orlov"},
}

var sales = map[int]Sale{
	1: {1, "Enterprise License Q2", "Negotiation", "RUB 1 200 000", "2026-06-30", "70%"},
	2: {2, "Support Contract 2026", "Proposal", "RUB 360 000", "2026-04-15", "50%"},
}

var contacts = []Contact{
	{1, "Ivan Petrov", "CEO", "+7 999 000-00-01"},
	{2, "Maria Sidorova", "CFO", "+7 999 000-00-02"},
	{3, "Dmitry Volkov", "CTO", "+7 999 000-00-03"},
}

// -- Handlers --

func writeJSON(w http.ResponseWriter, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	json.NewEncoder(w).Encode(v)
}

func writeNotFound(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	http.Error(w, `{"error":"not found"}`, http.StatusNotFound)
}

func holdingHandler(w http.ResponseWriter, r *http.Request) {
	delayBetween(50, 800) // HIGH VARIANCE
	idStr := strings.TrimPrefix(r.URL.Path, "/api/holdings/")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		writeNotFound(w)
		return
	}
	h, ok := holdings[id]
	if !ok {
		writeNotFound(w)
		return
	}
	writeJSON(w, h)
}

func holdingOrgsHandler(w http.ResponseWriter, r *http.Request) {
	delayBetween(80, 400)
	parts := strings.Split(r.URL.Path, "/")
	if len(parts) < 5 {
		writeNotFound(w)
		return
	}
	id, err := strconv.Atoi(parts[3])
	if err != nil {
		writeNotFound(w)
		return
	}
	orgs, ok := holdingOrgs[id]
	if !ok {
		orgs = []Organisation{}
	}
	writeJSON(w, orgs)
}

func organisationHandler(w http.ResponseWriter, r *http.Request) {
	delayBetween(30, 200)
	idStr := strings.TrimPrefix(r.URL.Path, "/api/organisations/")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		writeNotFound(w)
		return
	}
	org, ok := organisations[id]
	if !ok {
		writeNotFound(w)
		return
	}
	writeJSON(w, org)
}

func leadHandler(w http.ResponseWriter, r *http.Request) {
	delayBetween(20, 150)
	idStr := strings.TrimPrefix(r.URL.Path, "/api/leads/")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		writeNotFound(w)
		return
	}
	lead, ok := leads[id]
	if !ok {
		writeNotFound(w)
		return
	}
	writeJSON(w, lead)
}

func saleHandler(w http.ResponseWriter, r *http.Request) {
	delayBetween(20, 150)
	idStr := strings.TrimPrefix(r.URL.Path, "/api/sales/")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		writeNotFound(w)
		return
	}
	sale, ok := sales[id]
	if !ok {
		writeNotFound(w)
		return
	}
	writeJSON(w, sale)
}

func contactsHandler(w http.ResponseWriter, r *http.Request) {
	delayBetween(40, 300)
	writeJSON(w, contacts)
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.WriteHeader(http.StatusOK)
	w.Write([]byte("ok"))
}

// -- Router --

func router(w http.ResponseWriter, r *http.Request) {
	path := r.URL.Path

	if r.Method == http.MethodOptions {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "traceparent,tracestate,content-type")
		w.WriteHeader(http.StatusNoContent)
		return
	}

	switch {
	case path == "/healthz":
		healthHandler(w, r)
	case strings.HasSuffix(path, "/contacts"):
		contactsHandler(w, r)
	case strings.HasPrefix(path, "/api/holdings/") && strings.HasSuffix(path, "/organisations"):
		holdingOrgsHandler(w, r)
	case strings.HasPrefix(path, "/api/holdings/"):
		holdingHandler(w, r)
	case strings.HasPrefix(path, "/api/organisations/"):
		organisationHandler(w, r)
	case strings.HasPrefix(path, "/api/leads/"):
		leadHandler(w, r)
	case strings.HasPrefix(path, "/api/sales/"):
		saleHandler(w, r)
	default:
		writeNotFound(w)
	}
}

func main() {
	rand.Seed(time.Now().UnixNano())

	ctx := context.Background()
	shutdown, err := initTracer(ctx)
	if err != nil {
		log.Fatalf("failed to init tracer: %v", err)
	}
	defer shutdown()

	// otelhttp wraps the handler: extracts traceparent from incoming request,
	// creates a server span, and makes the span available via r.Context().
	handler := otelhttp.NewHandler(http.HandlerFunc(router), "crm-backend")

	log.Println("CRM backend listening on :8080")
	log.Fatal(http.ListenAndServe(":8080", handler))
}
