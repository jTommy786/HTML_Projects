<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");

$host = "localhost";
$user = "root";
$pass = "Julianbonilla1"; // Cambia esto si le pusiste contraseña a MySQL Workbench
$db   = "registro_personas";

$conn = new mysqli($host, $user, $pass, $db);

if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "Error de conexión: " . $conn->connect_error]);
    exit();
}

$metodo = $_SERVER["REQUEST_METHOD"];

if ($metodo === "GET") {
    $result = $conn->query("SELECT id, nombre, edad, dinero, fecha_registro FROM personas ORDER BY id DESC");
    $datos = [];
    while ($row = $result->fetch_assoc()) {
        $datos[] = $row;
    }
    echo json_encode($datos);

} elseif ($metodo === "POST") {
    $input = json_decode(file_get_contents("php://input"), true);
    $nombre = $input["nombre"] ?? "";
    $edad   = intval($input["edad"] ?? 0);
    $dinero = floatval($input["dinero"] ?? 0);

    if (empty($nombre)) {
        http_response_code(400);
        echo json_encode(["error" => "El nombre es obligatorio"]);
        exit();
    }

    $stmt = $conn->prepare("INSERT INTO personas (nombre, edad, dinero) VALUES (?, ?, ?)");
    $stmt->bind_param("sid", $nombre, $edad, $dinero);

    if ($stmt->execute()) {
        echo json_encode(["mensaje" => "Guardado con éxito", "id" => $stmt->insert_id]);
    } else {
        http_response_code(500);
        echo json_encode(["error" => "No se pudo guardar"]);
    }
    $stmt->close();
}

$conn->close();
?>