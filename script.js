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
        let suma = 0;
        let multiplo = 2;
        for (let i = cuerpo.length - 1; i >= 0; i--) {
            suma += multiplo * parseInt(cuerpo.charAt(i), 10);
            multiplo = multiplo < 7 ? multiplo + 1 : 2;
        }
        const resto = 11 - (suma % 11);
        if (resto === 11) return '0';
        if (resto === 10) return 'K';
        return String(resto);
    }

    //pone puntos al rut cada 3 digitos desde la derecha
    function formatearCuerpo(cuerpo) {
        return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    }

    //toma cualquier rut escrito y lo normaliza, valida y separa en partes
    function descomponerRut(entrada) {
        const s = String(entrada).trim().toUpperCase().replace(/[^\dK]/g, '');
        if (!s) return { cuerpo: '', dv: '', valido: false, rutKey: '', rutFormateado: '' };

        let cuerpo = '';
        let dv = '';

        if (s.endsWith('K')) { //si termina en K, ese es el dv
            dv = 'K';
            cuerpo = s.slice(0, -1);
        } else {
            if (s.length >= 9) { //si tiene 9 o mas caracteres, asumimos que el ultimo es el dv
                dv = s.slice(-1);
                cuerpo = s.slice(0, -1);
            } else { //si tiene menos, calculamos el dv
                cuerpo = s;
                dv = calcularDV(cuerpo);
            }
        }

        if (!/^\d+$/.test(cuerpo) || cuerpo.length < 1) {
            return { cuerpo: '', dv: '', valido: false, rutKey: '', rutFormateado: '' };
        }

        const dvCalc = calcularDV(cuerpo);
        const valido = dv === dvCalc;
        const rutFormateado = `${formatearCuerpo(cuerpo)}-${dv}`;
        const rutKey = `${cuerpo}${dv}`; //clave sin puntos ni guion

        return { cuerpo, dv, valido, rutKey, rutFormateado, dvCalc };
    }

    //cuando el campo rut pierde el foco, lo formateamos y corregimos dv si esta mal
    rutInput.addEventListener('blur', () => {
        const info = descomponerRut(rutInput.value);
        if (!info.cuerpo) {
            rutInput.value = '';
            return;
        }
        const dvUsar = info.dv === info.dvCalc ? info.dv : info.dvCalc;
        rutInput.value = `${formatearCuerpo(info.cuerpo)}-${dvUsar}`;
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