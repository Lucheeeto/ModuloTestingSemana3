document.addEventListener('DOMContentLoaded', () => { //cuando la pagina termina de cargar, arrancamos todo
    const form = document.getElementById('fichaForm'); //agarramos el formulario
    const cerrarBtn = document.getElementById('cerrarBtn'); //boton para cerrar
    const buscarBtn = document.getElementById('buscarBtn'); //boton para buscar
    const buscarApellido = document.getElementById('buscarApellido'); //campo para escribir apellido a buscar
    const resultados = document.getElementById('resultados'); //donde se muestran los resultados
    const rutInput = document.getElementById('rut'); //campo del rut
    const telefonoInput = document.getElementById('telefono'); //campo del telefono

    //validacion en tiempo real para telefono: solo deja + al inicio y numeros
    telefonoInput.addEventListener('input', () => {
        let valor = telefonoInput.value;
        if (valor.startsWith('+')) { //si empieza con +, dejamos solo numeros despues
            valor = '+' + valor.slice(1).replace(/[^\d]/g, '');
        } else { //si no empieza con +, dejamos solo numeros
            valor = valor.replace(/[^\d]/g, '');
        }
        telefonoInput.value = valor; //actualizamos el valor limpio
    });

    //funcion para traer registros guardados en localstorage
    function obtenerRegistros() {
        return JSON.parse(localStorage.getItem('fichasMedicas')) || [];
    }

    //funcion para guardar registros en localstorage
    function guardarRegistros(registros) {
        localStorage.setItem('fichasMedicas', JSON.stringify(registros));
    }

    //calcula el digito verificador oficial del rut
    function calcularDV(cuerpo) {
        // Limpiar el cuerpo de puntos y otros caracteres
        cuerpo = cuerpo.toString().replace(/\./g, '');
        
        let suma = 0;
        let multiplicador = 2;
        
        // Recorrer el RUT de derecha a izquierda
        for (let i = cuerpo.length - 1; i >= 0; i--) {
            suma += parseInt(cuerpo.charAt(i), 10) * multiplicador;
            multiplicador = multiplicador < 7 ? multiplicador + 1 : 2;
        }
        
        const resto = suma % 11;
        const dv = 11 - resto;
        
        // Ajustar los casos especiales
        if (dv === 11) return '0';
        if (dv === 10) return 'K';
        return dv.toString();
    }

    //pone puntos al rut cada 3 digitos desde la derecha
    function formatearCuerpo(cuerpo) {
        cuerpo = cuerpo.replace(/\./g, '');
        
        if (cuerpo.length <= 3) {
            return cuerpo;
        }
        
        let resultado = '';
        let contador = 0;
        
        for (let i = cuerpo.length - 1; i >= 0; i--) {
            resultado = cuerpo[i] + resultado;
            contador++;
            
            if (contador % 3 === 0 && i !== 0) {
                resultado = '.' + resultado;
            }
        }
        
        return resultado;
    }

    //toma cualquier rut escrito y lo normaliza, valida y separa en partes
    function descomponerRut(entrada) {
        const s = String(entrada).trim().toUpperCase().replace(/[^\dK]/g, '');
        if (!s) return { cuerpo: '', dv: '', valido: false, rutKey: '', rutFormateado: '' };

        let cuerpo = '';
        let dv = '';

        if (s.length === 1) {
            if (s === 'K') {
                return { cuerpo: '', dv: 'K', valido: false, rutKey: '', rutFormateado: '' };
            } else {
                cuerpo = s;
                dv = calcularDV(cuerpo);
            }
        } else if (s.endsWith('K')) {
            dv = 'K';
            cuerpo = s.slice(0, -1);
        } else if (s.length <= 2) {
            cuerpo = s;
            dv = calcularDV(cuerpo);
        } else {
            dv = s.slice(-1);
            cuerpo = s.slice(0, -1);
        }

        if (!/^\d+$/.test(cuerpo) || cuerpo.length < 1) {
            return { cuerpo: '', dv: '', valido: false, rutKey: '', rutFormateado: '' };
        }

        const dvCalc = calcularDV(cuerpo);
        const valido = dv === dvCalc;
        const rutFormateado = `${formatearCuerpo(cuerpo)}-${dvCalc}`;
        const rutKey = `${cuerpo}${dvCalc}`;

        return { cuerpo, dv, valido, rutKey, rutFormateado, dvCalc };
    }

    //cuando el campo rut pierde el foco, lo formateamos y corregimos dv si esta mal
    rutInput.addEventListener('blur', () => {
        const info = descomponerRut(rutInput.value);
        
        if (!info.cuerpo) {
            if (rutInput.value.trim() !== '') {
                alert('RUT inválido. Por favor, ingrese un RUT válido.');
            }
            rutInput.value = '';
            return;
        }
        
        rutInput.value = info.rutFormateado;
    });
    //busqueda en vivo por apellido
    buscarApellido.addEventListener('input', () => {
        const q = buscarApellido.value.trim().toLowerCase();
        const registros = obtenerRegistros();
        if (!q) {
            mostrarResultados(registros);
            return;
        }
        const encontrados = registros.filter(r => r.apellidos.toLowerCase().includes(q));
        mostrarResultados(encontrados);
    });

    //cuando se envia el formulario
    form.addEventListener('submit', function (e) {
        e.preventDefault();

        const infoRut = descomponerRut(form.rut.value);
        if (!infoRut.cuerpo) {
            alert('Ingrese un RUT valido.');
            form.rut.focus();
            return;
        }
        if (!infoRut.valido) {
            const corregido = `${formatearCuerpo(infoRut.cuerpo)}-${infoRut.dvCalc}`;
            if (!confirm(`El digito verificador no coincide.\nDesea corregir a: ${corregido}?`)) {
                form.rut.focus();
                return;
            }
            rutInput.value = corregido;
        }
        if (!/^\+?\d{8,15}$/.test(form.telefono.value)) {
            alert('Ingrese un telefono valido. Solo numeros y opcionalmente un + al inicio.');
            form.telefono.focus();
            return;
        }

        const ficha = {
            rut: `${formatearCuerpo(infoRut.cuerpo)}-${calcularDV(infoRut.cuerpo)}`,
            rutKey: `${infoRut.cuerpo}${calcularDV(infoRut.cuerpo)}`,
            nombres: form.nombres.value.trim(),
            apellidos: form.apellidos.value.trim(),
            direccion: form.direccion.value.trim(),
            ciudad: form.ciudad.value.trim(),
            telefono: form.telefono.value.trim(),
            email: form.email.value.trim(),
            fechaNacimiento: form.fechaNacimiento.value,
            estadoCivil: form.estadoCivil.value,
            comentarios: form.comentarios.value.trim()
        };

        if (!ficha.nombres || !ficha.apellidos || !ficha.direccion || !ficha.ciudad ||
            !ficha.telefono || !ficha.email || !ficha.fechaNacimiento || !ficha.estadoCivil) {
            alert('Por favor, complete todos los campos obligatorios.');
            return;
        }

        let registros = obtenerRegistros();
        const idx = registros.findIndex(r => r.rutKey === ficha.rutKey);

        if (idx !== -1) {
            if (confirm('El RUT ya existe. Desea sobrescribir el registro?')) {
                registros[idx] = ficha;
            } else {
                return;
            }
        } else {
            registros.push(ficha);
        }

        guardarRegistros(registros);
        alert('Registro guardado correctamente.');
        form.reset();
        rutInput.value = '';

        mostrarResultados(registros);
    });

    //boton cerrar
    cerrarBtn.addEventListener('click', () => {
        if (confirm("Seguro que desea cerrar el formulario?")) {
            window.location.href = "https://www.google.com";
        }
    });

    //boton buscar
    buscarBtn.addEventListener('click', () => {
        const q = buscarApellido.value.trim().toLowerCase();
        const registros = obtenerRegistros();
        const lista = q ? registros.filter(r => r.apellidos.toLowerCase().includes(q)) : registros;
        mostrarResultados(lista);
    });

    //muestra la tabla con los resultados
    function mostrarResultados(lista) {
        if (!lista || lista.length === 0) {
            resultados.innerHTML = "<p>No se encontraron registros.</p>";
            return;
        }
        let html = `<table>
            <thead>
                <tr>
                    <th>RUT</th>
                    <th>Nombres</th>
                    <th>Apellidos</th>
                    <th>Ciudad</th>
                    <th>Direccion</th>
                    <th>Telefono</th>
                    <th>Email</th>
                    <th>Fecha Nac.</th>
                    <th>Estado Civil</th>
                    <th>Comentarios</th>
                    <th>Acciones</th>
                </tr>
            </thead>
            <tbody>`;
        lista.forEach((ficha, index) => {
            html += `<tr>
                <td>${ficha.rut}</td>
                <td>${ficha.nombres}</td>
                <td>${ficha.apellidos}</td>
                <td>${ficha.ciudad}</td>
                <td>${ficha.direccion}</td>
                <td>${ficha.telefono}</td>
                <td>${ficha.email}</td>
                <td>${ficha.fechaNacimiento}</td> <!-- 🔹 Nuevo -->
                <td>${ficha.estadoCivil}</td> <!-- 🔹 Nuevo -->
                <td>${ficha.comentarios || ''}</td> <!-- 🔹 Nuevo -->
                <td><button class="btn-eliminar" data-index="${index}">Eliminar</button></td>
            </tr>`;
        });
        html += `</tbody></table>`;
        resultados.innerHTML = html;

        //evento para eliminar
        document.querySelectorAll('.btn-eliminar').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const idx = e.target.getAttribute('data-index');
                let registros = obtenerRegistros();
                if (confirm(`¿Seguro que deseas eliminar el registro de ${registros[idx].nombres} ${registros[idx].apellidos}?`)) {
                    registros.splice(idx, 1);
                    guardarRegistros(registros);
                    mostrarResultados(registros);
                }
            });
        });
    }



    //mostrar todos los registros al cargar
    mostrarResultados(obtenerRegistros());
});